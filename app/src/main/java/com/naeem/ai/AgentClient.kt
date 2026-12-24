package com.naeem.ai

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.net.URLEncoder
import java.util.concurrent.TimeUnit

data class EmaAgentTask(val id:String,val title:String,val goal:String,val status:String,val autonomyMode:String,val scope:String,val createdAt:String,val updatedAt:String)
data class EmaAgentModel(val id:String,val modelId:String,val name:String,val maker:String,val provider:String,val description:String,val free:Boolean,val supportsReasoning:Boolean,val estimatedCredits:Long = 0L,val pricingAvailable:Boolean = true)
data class EmaAgentEvent(val id:String,val type:String,val message:String,val agentKey:String,val provider:String,val model:String,val createdAt:String,val fromAgentKey:String = "",val toAgentKey:String = "",val maker:String = "")
data class EmaAgentStep(val id:String,val order:Int,val agentKey:String,val title:String,val status:String,val model:String,val provider:String,val output:String,val maker:String = "")
data class EmaAgentPaidQuote(val id:String,val estimatedCredits:Long,val expiresAt:String,val status:String)
data class EmaAgentTaskDetail(val task:EmaAgentTask,val steps:List<EmaAgentStep>,val events:List<EmaAgentEvent>,val finalOutput:String,val errorMessage:String,val sources:List<WebFinding> = emptyList(),val paidQuote:EmaAgentPaidQuote? = null)
data class EmaAgentSubmitResult(val task:EmaAgentTask,val stage:String)
data class EmaDebateSession(val id:String,val prompt:String,val modelA:String,val modelB:String,val rounds:Int,val status:String,val summary:String,val errorMessage:String)
data class EmaDebateTurn(val id:String,val round:Int,val speaker:String,val model:String,val provider:String,val type:String,val content:String)
data class EmaDebateDetail(val session:EmaDebateSession,val turns:List<EmaDebateTurn>)

class AgentClient {
    private val http=OkHttpClient.Builder().connectTimeout(20,TimeUnit.SECONDS).readTimeout(80,TimeUnit.SECONDS).writeTimeout(25,TimeUnit.SECONDS).callTimeout(95,TimeUnit.SECONDS).build()
    private suspend fun call(token:String,path:String="",method:String="GET",body:JSONObject?=null):JSONObject=withContext(Dispatchers.IO){
        require(token.isNotBlank()){"برای استفاده از ایجنت ابتدا وارد حساب شو."}
        val builder=Request.Builder().url(EmaSupabaseConfig.URL+"/functions/v1/agent-core"+path).header("apikey",EmaSupabaseConfig.PUBLISHABLE_KEY).header("Authorization","Bearer "+token).header("Accept","application/json")
        when (method) {
            "POST" -> builder.post((body?:JSONObject()).toString().toRequestBody("application/json; charset=utf-8".toMediaType()))
            "DELETE" -> builder.delete()
            else -> builder.get()
        }
        http.newCall(builder.build()).execute().use{response->
            val raw=response.body?.string().orEmpty()
            val parsed=runCatching{JSONObject(raw)}.getOrElse{JSONObject()}
            if(!response.isSuccessful){
                val error=parsed.optJSONObject("error")
                val message=error?.optString("message")?.takeIf{it.isNotBlank()}?:error?.optString("code")?.takeIf{it.isNotBlank()}?:"خطای ایجنت EMA (HTTP "+response.code+")"
                throw IllegalStateException(message)
            }
            parsed
        }
    }
    private fun parseTask(item:JSONObject)=EmaAgentTask(item.optString("id"),item.optString("title"),item.optString("goal"),item.optString("status","queued"),item.optString("autonomy_mode","supervised"),item.optString("scope","all"),item.optString("created_at"),item.optString("updated_at"))
    suspend fun loadTasks(token:String):List<EmaAgentTask>{val a=call(token).optJSONArray("tasks")?:JSONArray();return (0 until a.length()).mapNotNull{a.optJSONObject(it)?.let(::parseTask)}}
    suspend fun loadModels(token:String):List<EmaAgentModel>{
        val a=call(token,"/models").optJSONArray("models")?:JSONArray()
        return (0 until a.length()).mapNotNull{i->val x=a.optJSONObject(i)?:return@mapNotNull null;EmaAgentModel(x.optString("id"),x.optString("modelId"),x.optString("name",x.optString("modelId")),x.optString("maker"),x.optString("provider"),x.optString("description"),x.optBoolean("free"),x.optBoolean("supportsReasoning"),x.optLong("estimatedCredits",0L),x.optBoolean("pricingAvailable",true)).takeIf{it.id.isNotBlank()&&it.modelId.isNotBlank()}}
    }
    suspend fun loadTaskDetail(token:String,taskId:String):EmaAgentTaskDetail{
        val r=call(token,"/?task_id="+URLEncoder.encode(taskId,"UTF-8"))
        val task=r.optJSONObject("task")?:throw IllegalStateException("جزئیات مأموریت در پاسخ سرور وجود ندارد.")
        val sa=r.optJSONArray("steps")?:JSONArray()
        val steps=(0 until sa.length()).mapNotNull{i->val x=sa.optJSONObject(i)?:return@mapNotNull null;val input=x.optJSONObject("input")?:JSONObject();val output=x.optJSONObject("output")?:JSONObject();EmaAgentStep(x.optString("id"),x.optInt("step_order"),x.optString("agent_key"),x.optString("title"),x.optString("status"),output.optString("model_label",output.optString("model",input.optString("model_label",input.optString("model_id")))),output.optString("provider",input.optString("provider")),output.optString("content"),output.optString("maker",input.optString("maker")))}
        val ea=r.optJSONArray("events")?:JSONArray()
        val events=(0 until ea.length()).mapNotNull{i->val x=ea.optJSONObject(i)?:return@mapNotNull null;val m=x.optJSONObject("metadata")?:JSONObject();EmaAgentEvent(x.optString("id"),x.optString("event_type"),x.optString("message"),m.optString("agent_key",m.optString("to")),m.optString("provider"),m.optString("model_label",m.optString("model")),x.optString("created_at"),m.optString("from"),m.optString("to"),m.optString("maker"))}
        val result=task.optJSONObject("result")?:JSONObject()
        val sourceArray=result.optJSONArray("sources")?:JSONArray()
        val sources=(0 until sourceArray.length()).mapNotNull { index ->
            val item=sourceArray.optJSONObject(index)?:return@mapNotNull null
            val url=item.optString("url").trim()
            val title=item.optString("title").trim()
            if(title.isBlank() || !url.startsWith("https://")) null
            else WebFinding(title,url,item.optString("snippet"))
        }
        val quoteJson = r.optJSONObject("paid_quote")
        val paidQuote = quoteJson?.let { EmaAgentPaidQuote(it.optString("id"), it.optLong("estimated_credits"), it.optString("expires_at"), it.optString("status")) }
        return EmaAgentTaskDetail(parseTask(task),steps,events,result.optString("summary"),task.optString("error_message"),sources,paidQuote)
    }
    suspend fun approvePaidQuote(token:String,taskId:String,quoteId:String) {
        call(token,"/?action=approve_paid_quote&task_id="+URLEncoder.encode(taskId,"UTF-8"),"POST",
            JSONObject().put("task_id",taskId).put("quote_id",quoteId))
    }
    suspend fun finishTask(token: String, taskId: String) {
        call(token, "/?action=finish&task_id=" + URLEncoder.encode(taskId, "UTF-8"), "POST")
    }
    suspend fun deleteTask(token: String, taskId: String) {
        call(token, "/?task_id=" + URLEncoder.encode(taskId, "UTF-8"), "DELETE")
    }
    suspend fun createTask(token:String,title:String,goal:String,supervised:Boolean,agentModels:Map<String,String> = emptyMap(),defaultModelId:String = "",communicationMode:String = "sequential"):EmaAgentSubmitResult{
        val overrides = JSONObject()
        agentModels.forEach { (key, value) -> if (key.isNotBlank() && value.isNotBlank()) overrides.put(key, value) }
        val payload = JSONObject().put("title",title.trim()).put("goal",goal.trim()).put("autonomy_mode",if(supervised)"supervised" else "autonomous").put("scope","all").put("agent_models", overrides).put("default_model_id",defaultModelId).put("communication_mode",communicationMode)
        val r=call(token,"","POST",payload)
        val task=r.optJSONObject("task")?:throw IllegalStateException("وظیفه در پاسخ سرور وجود ندارد.")
        return EmaAgentSubmitResult(parseTask(task),r.optJSONObject("engine")?.optString("stage").orEmpty())
    }
    suspend fun startDebate(token:String,prompt:String,modelA:String,modelB:String,rounds:Int):EmaDebateSession{
        val r=call(token,"/debates","POST",JSONObject().put("prompt",prompt.trim()).put("model_a",modelA).put("model_b",modelB).put("rounds",rounds.coerceIn(1,2)))
        return parseDebateSession(r.optJSONObject("session")?:throw IllegalStateException("جلسه مناظره در پاسخ سرور وجود ندارد."))
    }
    suspend fun loadDebate(token:String,sessionId:String):EmaDebateDetail{
        val r=call(token,"/debates?id="+URLEncoder.encode(sessionId,"UTF-8"))
        val session=r.optJSONObject("session")?:throw IllegalStateException("جلسه مناظره پیدا نشد.")
        val a=r.optJSONArray("turns")?:JSONArray()
        val turns=(0 until a.length()).mapNotNull{i->val x=a.optJSONObject(i)?:return@mapNotNull null;EmaDebateTurn(x.optString("id"),x.optInt("round_no"),x.optString("speaker_key"),x.optString("model_id"),x.optString("provider"),x.optString("turn_type"),x.optString("content"))}
        return EmaDebateDetail(parseDebateSession(session),turns)
    }
    private fun parseDebateSession(x:JSONObject)=EmaDebateSession(x.optString("id"),x.optString("prompt"),x.optString("model_a"),x.optString("model_b"),x.optInt("rounds",2),x.optString("status"),x.optJSONObject("moderator_summary")?.optString("content").orEmpty(),x.optString("error_message"))
}