package com.naeem.ai

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import okio.ByteString
import org.json.JSONObject
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.InetAddress
import java.net.NetworkInterface
import java.net.Inet4Address
import java.util.Collections
import java.security.MessageDigest
import java.security.SecureRandom
import java.security.cert.X509Certificate
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicReference
import javax.net.ssl.HostnameVerifier
import javax.net.ssl.SSLContext
import javax.net.ssl.TrustManager
import javax.net.ssl.X509TrustManager

data class PcBridgeDevice(val name: String, val ip: String, val port: Int, val fingerprint: String)

class PcBridgeClient(
    private val onStatus: (String) -> Unit,
    private val onScreen: (ByteArray) -> Unit,
    private val onControlPermission: (Boolean) -> Unit
) {
    @Volatile private var socket: WebSocket? = null
    @Volatile private var http: OkHttpClient? = null
    @Volatile private var connected = false
    @Volatile private var controlAllowed = false
    @Volatile private var pairedToken: String? = null
    @Volatile private var pairedHost: String? = null
    @Volatile private var pairedFingerprint: String? = null

    suspend fun discover(): List<PcBridgeDevice> = withContext(Dispatchers.IO) {
        val found = linkedMapOf<String, PcBridgeDevice>()
        DatagramSocket().use { datagram ->
            datagram.broadcast = true
            datagram.soTimeout = 250
            val payload = "NAEEM_BRIDGE_DISCOVER".toByteArray(Charsets.UTF_8)
            // Some Android hotspots/routers drop limited broadcast (255.255.255.255).
            // Send to each active IPv4 interface's directed broadcast as well.
            val targets = linkedMapOf<String, InetAddress>()
            runCatching { targets["255.255.255.255"] = InetAddress.getByName("255.255.255.255") }
            runCatching {
                Collections.list(NetworkInterface.getNetworkInterfaces()).forEach { network ->
                    if (!network.isUp || network.isLoopback || network.isVirtual) return@forEach
                    network.interfaceAddresses.forEach { address ->
                        val ip = address.address
                        val broadcast = address.broadcast
                        if (ip is Inet4Address && !ip.isLoopbackAddress && broadcast is Inet4Address) {
                            targets[broadcast.hostAddress.orEmpty()] = broadcast
                        }
                    }
                }
            }
            repeat(3) {
                targets.values.forEach { target ->
                    runCatching {
                        datagram.send(DatagramPacket(payload, payload.size, target, 8766))
                    }
                }
                Thread.sleep(120)
            }
            val deadline = System.currentTimeMillis() + 3200
            while (System.currentTimeMillis() < deadline) {
                try {
                    val buffer = ByteArray(4096)
                    val packet = DatagramPacket(buffer, buffer.size)
                    datagram.receive(packet)
                    val json = JSONObject(String(packet.data, 0, packet.length, Charsets.UTF_8))
                    val ip = json.optString("ip", packet.address.hostAddress.orEmpty())
                    if (ip.isNotBlank()) {
                        found[ip] = PcBridgeDevice(
                            json.optString("name", "Naeem AI Desktop"),
                            ip,
                            json.optInt("port", 8765),
                            json.optString("fingerprint", "")
                        )
                    }
                } catch (_: java.net.SocketTimeoutException) {
                    // Continue until the discovery window ends.
                } catch (_: Exception) {
                    // Ignore malformed or unrelated LAN packets.
                }
            }
        }
        found.values.toList()
    }

    suspend fun connect(ip: String, port: Int, pin: String, fingerprint: String) = withContext(Dispatchers.IO) {
        closeSocket()
        Thread.sleep(600)
        val normalizedFingerprint = fingerprint.filter { it.isLetterOrDigit() }.uppercase()
        require(normalizedFingerprint.length == 64) {
            "اثر انگشت امنیتی معتبر نیست؛ آن را دقیقاً از پنجره کامپیوتر وارد کن."
        }

        val samePairedComputer = pairedToken != null &&
            pairedHost == ip && pairedFingerprint == normalizedFingerprint
        val token: String

        if (samePairedComputer) {
            token = pairedToken!!
        } else {
            http?.dispatcher?.executorService?.shutdown()
            http?.connectionPool?.evictAll()

            val trustManager = object : X509TrustManager {
                override fun getAcceptedIssuers(): Array<X509Certificate> = emptyArray()
                override fun checkClientTrusted(chain: Array<out X509Certificate>?, authType: String?) = Unit
                override fun checkServerTrusted(chain: Array<out X509Certificate>?, authType: String?) {
                    val certificate = chain?.firstOrNull()
                        ?: throw java.security.cert.CertificateException("گواهی سرور دریافت نشد.")
                    certificate.checkValidity()
                    val actual = MessageDigest.getInstance("SHA-256").digest(certificate.encoded)
                        .joinToString("") { "%02X".format(it) }
                    if (!actual.equals(normalizedFingerprint, ignoreCase = true)) {
                        throw java.security.cert.CertificateException(
                            "اثر انگشت گواهی با کامپیوتر انتخاب‌شده مطابقت ندارد."
                        )
                    }
                }
            }
            val sslContext = SSLContext.getInstance("TLS").apply {
                init(null, arrayOf<TrustManager>(trustManager), SecureRandom())
            }
            val client = OkHttpClient.Builder()
                .sslSocketFactory(sslContext.socketFactory, trustManager)
                .hostnameVerifier(HostnameVerifier { _, _ -> true })
                .connectTimeout(8, TimeUnit.SECONDS)
                .readTimeout(0, TimeUnit.MILLISECONDS)
                .writeTimeout(15, TimeUnit.SECONDS)
                .build()
            http = client

            val pairJson = JSONObject().put("pin", pin).toString()
            val request = Request.Builder()
                .url("https://$ip:$port/pair")
                .post(pairJson.toRequestBody("application/json; charset=utf-8".toMediaType()))
                .build()
            token = client.newCall(request).execute().use { response ->
                val body = response.body?.string().orEmpty()
                if (!response.isSuccessful) {
                    val message = runCatching { JSONObject(body).optString("error") }.getOrDefault("")
                    throw IllegalStateException(
                        message.ifBlank { "جفت‌سازی ناموفق بود (" + response.code + ")." }
                    )
                }
                JSONObject(body).getString("token")
            }
            pairedToken = token
            pairedHost = ip
            pairedFingerprint = normalizedFingerprint
        }

        val client = http ?: throw IllegalStateException("سرویس اتصال آماده نیست.")
        val healthRequest = Request.Builder().url("https://$ip:$port/health").get().build()
        controlAllowed = client.newCall(healthRequest).execute().use { response ->
            if (!response.isSuccessful) throw IllegalStateException("خواندن وضعیت کامپیوتر ناموفق بود.")
            JSONObject(response.body?.string().orEmpty()).optBoolean("controlAllowed", false)
        }
        onControlPermission(controlAllowed)
        val wsRequest = Request.Builder().url("wss://$ip:$port/ws?token=$token").build()
        val opened = CountDownLatch(1)
        val failure = AtomicReference<String?>(null)
        socket = client.newWebSocket(wsRequest, object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: Response) {
                connected = true
                onStatus(if (controlAllowed) "گوشی وصل شد؛ تصویر زنده و کنترل کامپیوتر فعال است." else "تصویر زنده وصل شد؛ برای کنترل، اجازه را در پنجره ویندوز روشن و وضعیت را به‌روزرسانی کن.")
                opened.countDown()
            }

            override fun onMessage(webSocket: WebSocket, bytes: ByteString) {
                onScreen(bytes.toByteArray())
            }

            override fun onMessage(webSocket: WebSocket, text: String) {
                onStatus(text)
            }

            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                connected = false
                failure.set(t.message ?: "اتصال قطع شد.")
                onStatus("ارتباط قطع شد: " + (t.message ?: "خطای شبکه"))
                opened.countDown()
            }

            override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                connected = false
                onStatus("اتصال بسته شد.")
            }
        })

        if (!opened.await(12, TimeUnit.SECONDS)) {
            disconnect()
            throw IllegalStateException(
                "پاسخی از کامپیوتر دریافت نشد؛ فایروال ویندوز و شبکه را بررسی کن."
            )
        }
        failure.get()?.let { throw IllegalStateException(it) }
    }

    suspend fun refreshControlPermission(ip: String, port: Int): Boolean = withContext(Dispatchers.IO) {
        val client = http ?: throw IllegalStateException("ابتدا به کامپیوتر وصل شو.")
        val request = Request.Builder().url("https://$ip:$port/health").get().build()
        controlAllowed = client.newCall(request).execute().use { response ->
            if (!response.isSuccessful) throw IllegalStateException("خواندن وضعیت کنترل ناموفق بود.")
            JSONObject(response.body?.string().orEmpty()).optBoolean("controlAllowed", false)
        }
        onControlPermission(controlAllowed)
        onStatus(if (controlAllowed) "اجازه کنترل از ویندوز فعال است." else "اجازه کنترل هنوز در ویندوز خاموش است.")
        controlAllowed
    }

    fun sendMouseMove(x: Float, y: Float) =
        send(JSONObject().put("type", "mouse_move").put("x", x).put("y", y))
    fun click() = send(JSONObject().put("type", "mouse_click"))
    fun rightClick() = send(JSONObject().put("type", "mouse_right_click"))
    fun scroll(delta: Int) = send(JSONObject().put("type", "mouse_scroll").put("delta", delta.coerceIn(-1200, 1200)))
    fun key(key: String) = send(JSONObject().put("type", "key").put("key", key))
    fun typeText(value: String) =
        send(JSONObject().put("type", "type_text").put("text", value.take(2000)))
    fun launchApp(app: String) =
        send(JSONObject().put("type", "launch_app").put("app", app))

    private fun send(json: JSONObject) {
        if (connected) socket?.send(json.toString())
        else onStatus("ابتدا به کامپیوتر وصل شو.")
    }

    private fun closeSocket() {
        connected = false
        socket?.close(1000, "User disconnected")
        socket = null
    }

    fun disconnect() = closeSocket()

    fun dispose() {
        closeSocket()
        http?.dispatcher?.executorService?.shutdown()
        http?.connectionPool?.evictAll()
        http = null
        pairedToken = null
        pairedHost = null
        pairedFingerprint = null
    }
}
