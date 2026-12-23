package com.ema.junior

import android.content.Context
import android.opengl.GLES20
import android.opengl.GLSurfaceView
import android.opengl.Matrix
import android.view.View
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.FloatBuffer
import javax.microedition.khronos.egl.EGLConfig
import javax.microedition.khronos.opengles.GL10
import kotlin.math.cos
import kotlin.math.sin

/** Lightweight native GLES2 3D mascot. No network assets or image frames required. */
class Nick3DView(context: Context) : GLSurfaceView(context) {
    private val nickRenderer = NickRenderer()
    init {
        setEGLContextClientVersion(2)
        setRenderer(nickRenderer)
        renderMode = RENDERMODE_CONTINUOUSLY
        setZOrderOnTop(false)
        holder.setFormat(android.graphics.PixelFormat.OPAQUE)
        importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
    }
    fun setNickState(state: String) { nickRenderer.state = state }
}

private class NickRenderer : GLSurfaceView.Renderer {
    @Volatile var state: String = "idle"
    private var program = 0
    private var pos = 0
    private var normal = 0
    private var mvp = 0
    private var model = 0
    private var color = 0
    private var sphere: FloatBuffer? = null
    private var indices: java.nio.ShortBuffer? = null
    private var indexCount = 0
    private val projection = FloatArray(16)
    private val view = FloatArray(16)
    private val modelMatrix = FloatArray(16)
    private val mv = FloatArray(16)
    private val mvpMatrix = FloatArray(16)
    private val white = floatArrayOf(.88f,.94f,1f,1f)
    private val silver = floatArrayOf(.48f,.61f,.73f,1f)
    private val dark = floatArrayOf(.025f,.075f,.13f,1f)
    private val cyan = floatArrayOf(.05f,.78f,.96f,1f)
    private val blue = floatArrayOf(.035f,.25f,.62f,1f)
    private val gold = floatArrayOf(.95f,.62f,.19f,1f)
    private val black = floatArrayOf(.008f,.018f,.035f,1f)
    private val eyeBlue = floatArrayOf(.02f,.42f,.95f,1f)
    private val start = System.nanoTime()

    override fun onSurfaceCreated(gl: GL10?, config: EGLConfig?) {
        GLES20.glClearColor(.055f,.105f,.18f,1f)
        GLES20.glEnable(GLES20.GL_DEPTH_TEST)
        GLES20.glEnable(GLES20.GL_BLEND)
        GLES20.glBlendFunc(GLES20.GL_SRC_ALPHA,GLES20.GL_ONE_MINUS_SRC_ALPHA)
        val vs = """
            uniform mat4 uMvp; uniform mat4 uModel;
            attribute vec3 aPosition; attribute vec3 aNormal;
            varying vec3 vNormal;
            void main(){ vNormal=mat3(uModel)*aNormal; gl_Position=uMvp*vec4(aPosition,1.0); }
        """.trimIndent()
        val fs = """
            precision mediump float; uniform vec4 uColor; varying vec3 vNormal;
            void main(){ vec3 n=normalize(vNormal); float light=.48+.52*max(dot(n,normalize(vec3(-.4,.7,1.0))),0.0);
            gl_FragColor=vec4(uColor.rgb*light,uColor.a); }
        """.trimIndent()
        program = link(vs,fs)
        pos=GLES20.glGetAttribLocation(program,"aPosition")
        normal=GLES20.glGetAttribLocation(program,"aNormal")
        mvp=GLES20.glGetUniformLocation(program,"uMvp")
        model=GLES20.glGetUniformLocation(program,"uModel")
        color=GLES20.glGetUniformLocation(program,"uColor")
        makeSphere()
    }

    override fun onSurfaceChanged(gl: GL10?, width: Int, height: Int) {
        GLES20.glViewport(0,0,width,height)
        Matrix.perspectiveM(projection,0,34f,width.toFloat()/height.coerceAtLeast(1),.1f,30f)
        Matrix.setLookAtM(view,0,0f,.15f,7.2f,0f,0f,0f,0f,1f,0f)
    }

    override fun onDrawFrame(gl: GL10?) {
        GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT or GLES20.GL_DEPTH_BUFFER_BIT)
        GLES20.glUseProgram(program)
        val t=(System.nanoTime()-start)/1_000_000_000.0
        val speaking=state=="speaking"
        val thinking=state=="thinking"
        val bob=sin(t*1.65).toFloat()*.075f
        val yaw=sin(t*.72).toFloat()*.10f + if(thinking) -.13f else 0f
        Matrix.setIdentityM(modelMatrix,0)
        Matrix.translateM(modelMatrix,0,0f,bob,0f)
        Matrix.rotateM(modelMatrix,0,yaw*57.2958f,0f,1f,0f)
        // Body, floating lower torso and chest plate
        ball(0f,-.58f,0f,.53f,.68f,.34f,white)
        ball(0f,-.48f,.315f,.34f,.36f,.075f,blue)
        ball(0f,-.48f,.385f,.29f,.30f,.045f,dark)
        ball(0f,-.48f,.43f,.245f,.245f,.025f,cyan)
        ball(0f,-.48f,.458f,.19f,.19f,.018f,blue)
        // Neck and head
        ball(0f,.06f,0f,.22f,.24f,.22f,silver)
        ball(0f,.78f,0f,.91f,.86f,.69f,white)
        ball(0f,1.40f,.02f,.48f,.12f,.48f,blue)
        ball(0f,1.43f,.04f,.36f,.07f,.38f,cyan)
        // ear modules and cyan rings
        for (side in listOf(-1f,1f)) {
            ball(side*.91f,.72f,0f,.25f,.42f,.28f,gold)
            ball(side*1.00f,.72f,.06f,.19f,.34f,.24f,dark)
            ball(side*1.06f,.72f,.08f,.12f,.26f,.19f,cyan)
            ball(side*1.105f,.72f,.09f,.055f,.18f,.13f,blue)
        }
        // Large expressive eyes with iris, pupil and highlights
        val blink = if (sin(t*1.9)> .985) .16f else 1f
        for (side in listOf(-1f,1f)) {
            ball(side*.37f,.91f,.595f,.255f,.285f*blink,.095f,silver)
            ball(side*.37f,.91f,.665f,.205f,.235f*blink,.075f,black)
            ball(side*.37f,.91f,.724f,.145f,.17f*blink,.045f,eyeBlue)
            ball(side*.37f,.91f,.76f,.075f,.095f*blink,.025f,black)
            ball(side*.32f,1.00f,.79f,.045f,.05f,.018f,white)
            // brows
            ball(side*.37f,1.27f,.61f,.25f,.055f,.055f,dark)
        }
        // Mouth: smoothly opens and closes while talking
        val mouth = if(speaking) (.055f + (sin(t*11.0).toFloat().coerceAtLeast(0f)*.16f)) else if(thinking) .045f else .07f
        ball(0f,.43f,.68f,.19f,mouth,.045f,black)
        if (!speaking && !thinking) ball(0f,.39f,.715f,.11f,.018f,.012f,cyan)
        // antenna with glowing tip
        stick(0f,1.48f,0f,-.10f,.42f,0f,.045f,gold)
        ball(0f,1.94f,0f,.11f,.11f,.11f,cyan)
        ball(0f,1.94f,.065f,.045f,.045f,.045f,white)
        // Arms, shoulders, forearms, hands; gesture while speaking/thinking
        val swing=if(speaking) sin(t*5.2).toFloat()*.23f else sin(t*1.3).toFloat()*.07f
        for(side in listOf(-1f,1f)){
            val shoulderX=side*.53f
            ball(shoulderX,-.12f,0f,.25f,.25f,.25f,gold)
            if(thinking && side>0){
                stick(shoulderX,-.20f,.02f,side*.35f,.48f,.18f,.15f,white)
                ball(side*.86f,.48f,.20f,.17f,.17f,.17f,silver)
                ball(side*.75f,.91f,.54f,.13f,.19f,.12f,white)
            } else {
                val armY=-.38f + swing*side
                stick(shoulderX,-.18f,0f,side*.31f,armY,.10f,.18f,white)
                ball(side*.84f,armY,.10f,.19f,.19f,.18f,silver)
                stick(side*.84f,armY,.10f,side*.08f,-.18f,.04f,.13f,white)
                ball(side*.92f,armY-.20f,.13f,.16f,.16f,.13f,white)
                for(f in -1..1) ball(side*(.92f+f*.07f),armY-.32f,.16f,.045f,.10f,.045f,white)
            }
        }
        // Waist / hips and short articulated legs
        for(side in listOf(-1f,1f)){
            ball(side*.25f,-1.12f,0f,.22f,.23f,.23f,gold)
            stick(side*.25f,-1.15f,0f,side*.28f,-1.48f,0f,.16f,white)
            ball(side*.28f,-1.56f,.08f,.26f,.16f,.34f,blue)
            ball(side*.28f,-1.53f,.24f,.20f,.07f,.16f,cyan)
        }
        // Floating halo-like floor glow
        ball(0f,-1.83f,-.08f,1.05f,.035f,.30f,cyan)
    }

    private fun ball(x:Float,y:Float,z:Float,sx:Float,sy:Float,sz:Float,c:FloatArray){
        val m=FloatArray(16); Matrix.setIdentityM(m,0); Matrix.translateM(m,0,x,y,z); Matrix.scaleM(m,0,sx,sy,sz); draw(m,c)
    }
    private fun stick(x:Float,y:Float,z:Float,dx:Float,dy:Float,dz:Float,r:Float,c:FloatArray){
        val cx=(x+dx)/2f; val cy=(y+dy)/2f; val cz=(z+dz)/2f
        val len=kotlin.math.sqrt((dx-x)*(dx-x)+(dy-y)*(dy-y)+(dz-z)*(dz-z))
        val m=FloatArray(16); Matrix.setIdentityM(m,0); Matrix.translateM(m,0,cx,cy,cz); Matrix.scaleM(m,0,r,len/2f,r); draw(m,c)
    }
    private fun draw(local:FloatArray,c:FloatArray){
        val vertices=sphere ?: return
        Matrix.multiplyMM(mv,0,modelMatrix,0,local,0)
        Matrix.multiplyMM(mvpMatrix,0,projection,0,view,0)
        Matrix.multiplyMM(mvpMatrix,0,mvpMatrix,0,mv,0)
        GLES20.glUniformMatrix4fv(mvp,1,false,mvpMatrix,0)
        GLES20.glUniformMatrix4fv(model,1,false,mv,0)
        GLES20.glUniform4fv(color,1,c,0)
        vertices.position(0); GLES20.glEnableVertexAttribArray(pos); GLES20.glVertexAttribPointer(pos,3,GLES20.GL_FLOAT,false,24,vertices)
        vertices.position(3); GLES20.glEnableVertexAttribArray(normal); GLES20.glVertexAttribPointer(normal,3,GLES20.GL_FLOAT,false,24,vertices)
        val idx = indices ?: return
        idx.position(0)
        GLES20.glDrawElements(GLES20.GL_TRIANGLES,indexCount,GLES20.GL_UNSIGNED_SHORT,idx)
    }
    private fun makeSphere(){
        val lat=24; val lon=32; val v=ArrayList<Float>(); val ix=ArrayList<Short>()
        for(i in 0..lat){ val a=Math.PI*i/lat
            for(j in 0..lon){ val b=2*Math.PI*j/lon
                val x=(sin(a)*cos(b)).toFloat(); val y=cos(a).toFloat(); val z=(sin(a)*sin(b)).toFloat()
                v.add(x);v.add(y);v.add(z);v.add(x);v.add(y);v.add(z)
            }
        }
        for(i in 0 until lat) for(j in 0 until lon){
            val p=(i*(lon+1)+j).toShort(); val q=(p.toInt()+lon+1).toShort()
            ix.add(p);ix.add(q);ix.add((p.toInt()+1).toShort());ix.add((p.toInt()+1).toShort());ix.add(q);ix.add((q.toInt()+1).toShort())
        }
        val vb=ByteBuffer.allocateDirect(v.size*4).order(ByteOrder.nativeOrder()).asFloatBuffer(); v.forEach{vb.put(it)};vb.position(0);sphere=vb
        val ib=ByteBuffer.allocateDirect(ix.size*2).order(ByteOrder.nativeOrder()).asShortBuffer();ix.forEach{ib.put(it)};ib.position(0);indices=ib;indexCount=ix.size
    }
    private fun link(vs:String,fs:String):Int{
        fun shader(type:Int,src:String):Int{val s=GLES20.glCreateShader(type);GLES20.glShaderSource(s,src);GLES20.glCompileShader(s);return s}
        val v=shader(GLES20.GL_VERTEX_SHADER,vs);val f=shader(GLES20.GL_FRAGMENT_SHADER,fs);val p=GLES20.glCreateProgram()
        GLES20.glAttachShader(p,v);GLES20.glAttachShader(p,f);GLES20.glLinkProgram(p);return p
    }
}
