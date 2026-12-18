package com.naeem.ai

import okhttp3.Dns
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject
import java.net.InetAddress
import java.net.UnknownHostException
import java.net.URLEncoder
import java.util.concurrent.TimeUnit

/**
 * Uses Android's normal DNS first. Only if it fails, resolves the requested host
 * through DNS-over-HTTPS. The DoH bootstrap addresses are used only to reach the
 * public resolvers; the original HTTPS hostname and certificate validation remain intact.
 */
internal object EmaFallbackDns : Dns {
    private val bootstrapDns = object : Dns {
        override fun lookup(hostname: String): List<InetAddress> = when (hostname.lowercase()) {
            "dns.google" -> listOf(InetAddress.getByAddress(hostname, byteArrayOf(8, 8, 8, 8)))
            "cloudflare-dns.com" -> listOf(InetAddress.getByAddress(hostname, byteArrayOf(1, 1, 1, 1)))
            else -> Dns.SYSTEM.lookup(hostname)
        }
    }

    private val resolverClient = OkHttpClient.Builder()
        .dns(bootstrapDns)
        .connectTimeout(5, TimeUnit.SECONDS)
        .readTimeout(5, TimeUnit.SECONDS)
        .callTimeout(7, TimeUnit.SECONDS)
        .build()

    override fun lookup(hostname: String): List<InetAddress> {
        try {
            return Dns.SYSTEM.lookup(hostname)
        } catch (_: UnknownHostException) {
            // Fall through to encrypted DNS; never weaken TLS or accept invalid certificates.
        }
        val found = linkedMapOf<String, InetAddress>()
        val encoded = URLEncoder.encode(hostname, "UTF-8")
        val resolvers = listOf(
            "https://dns.google/resolve?name=$encoded&type=A",
            "https://dns.google/resolve?name=$encoded&type=AAAA",
            "https://cloudflare-dns.com/dns-query?name=$encoded&type=A",
            "https://cloudflare-dns.com/dns-query?name=$encoded&type=AAAA"
        )
        for (url in resolvers) {
            try {
                val request = Request.Builder().url(url)
                    .header("Accept", "application/dns-json")
                    .get().build()
                resolverClient.newCall(request).execute().use { response ->
                    if (!response.isSuccessful) return@use
                    val payload = JSONObject(response.body?.string().orEmpty())
                    val answers = payload.optJSONArray("Answer") ?: return@use
                    for (i in 0 until answers.length()) {
                        val item = answers.optJSONObject(i) ?: continue
                        val type = item.optInt("type")
                        val address = item.optString("data").trim()
                        if (type !in setOf(1, 28) || address.isBlank()) continue
                        val parsed = runCatching { InetAddress.getByName(address) }.getOrNull() ?: continue
                        found.putIfAbsent(parsed.hostAddress ?: address, parsed)
                    }
                }
            } catch (_: Exception) {
                // Try the next public resolver / address family.
            }
            if (found.isNotEmpty()) break
        }
        if (found.isEmpty()) throw UnknownHostException("DNS معمول گوشی و DNS امن جایگزین هر دو برای $hostname ناموفق بودند؛ اتصال اینترنت یا محدودیت شبکه را بررسی کن.")
        return found.values.toList()
    }
}
