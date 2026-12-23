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
            void main(){
              vec3 n=normalize(vNormal);
              vec3 lightDir=normalize(vec3(-.45,.78,1.0));
              vec3 viewDir=normalize(vec3(0.0,0.0,2.0));
              float diffuse=max(dot(n,lightDir),0.0);
              vec3 halfDir=normalize(lightDir+viewDir);
              float specular=pow(max(dot(n,halfDir),0.0),30.0);
              float rim=pow(1.0-max(dot(n,viewDir),0.0),2.0);
              vec3 lit=uColor.rgb*(.30+.70*diffuse)+vec3(.30,.46,.62)*specular*.62+vec3(.02,.15,.22)*rim*.22;
              gl_FragColor=vec4(lit,uColor.a);
            }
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
        // Armored torso with a layered luminous chest reactor
        ball(0f,-.58f,0f,.55f,.68f,.37f,white)
        ball(0f,-.48f,.315f,.37f,.39f,.095f,gold)
        ball(0f,-.48f,.37f,.34f,.36f,.085f,blue)
        ball(0f,-.48f,.435f,.29f,.31f,.055f,dark)
        ball(0f,-.48f,.475f,.235f,.255f,.035f,cyan)
        ball(0f,-.48f,.505f,.175f,.195f,.025f,blue)
        ball(0f,-.48f,.53f,.105f,.12f,.018f,white)
        for (side in listOf(-1f,1f)) {
            ball(side*.34f,-.28f,.30f,.075f,.10f,.06f,gold)
            ball(side*.37f,-.82f,.24f,.12f,.075f,.08f,blue)
        }
        // Neck with articulated collar and sculpted head shell
        ball(0f,.06f,0f,.24f,.25f,.23f,gold)
        ball(0f,.10f,0f,.19f,.22f,.19f,silver)
        ball(0f,.78f,0f,.91f,.86f,.69f,white)
        // Curved-looking front visor: layered 3D shells, not a flat image
        ball(0f,.79f,.565f,.74f,.57f,.155f,blue)
        ball(0f,.79f,.665f,.68f,.51f,.115f,dark)
        ball(0f,.79f,.735f,.61f,.445f,.065f,black)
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
            ball(side*.37f,.91f,.785f,.255f,.285f*blink,.095f,silver)
            ball(side*.37f,.91f,.855f,.205f,.235f*blink,.075f,black)
            ball(side*.37f,.91f,.914f,.145f,.17f*blink,.045f,eyeBlue)
            ball(side*.37f,.91f,.95f,.075f,.095f*blink,.025f,black)
            ball(side*.32f,1.00f,.985f,.045f,.05f,.018f,white)
            // expressive brows and cheek lights
            ball(side*.37f,1.27f,.80f,.25f,.055f,.055f,dark)
            ball(side*.57f,.52f,.82f,.075f,.055f,.035f,cyan)
        }
        // Mouth: smoothly opens and closes while talking
        val mouth = if(speaking) (.055f + (sin(t*11.0).toFloat().coerceAtLeast(0f)*.16f)) else if(thinking) .045f else .07f
        ball(0f,.43f,.865f,.19f,mouth,.045f,black)
        if (!speaking && !thinking) ball(0f,.39f,.895f,.11f,.018f,.012f,cyan)
        // antenna with glowing tip
        stick(0f,1.48f,0f,-.10f,.42f,0f,.045f,gold)
        ball(0f,1.94f,0f,.11f,.11f,.11f,cyan)
        ball(0f,1.94f,.065f,.045f,.045f,.045f,white)
        // Arms, shoulders, forearms, hands; gesture while speaking/thinking
        val swing=if(speaking) sin(t*5.2).toFloat()*.23f else sin(t*1.3).toFloat()*.07f
        for(side in listOf(-1f,1f)){
            val shoulderX=side*.55f
            ball(shoulderX,-.12f,0f,.29f,.29f,.29f,gold)
            ball(shoulderX,-.12f,.12f,.235f,.235f,.20f,blue)
            if(thinking && side>0){
                stick(shoulderX,-.20f,.02f,side*.35f,.48f,.18f,.15f,white)
                ball(side*.86f,.48f,.20f,.17f,.17f,.17f,silver)
                ball(side*.75f,.91f,.54f,.13f,.19f,.12f,white)
            } else {
                val armY=-.38f + swing*side
                stick(shoulderX,-.18f,0f,side*.31f,armY,.10f,.18f,white)
                ball(side*.84f,armY,.10f,.205f,.205f,.19f,gold)
                stick(side*.84f,armY,.10f,side*.08f,-.18f,.04f,.15f,white)
                ball(side*.91f,armY-.20f,.13f,.18f,.17f,.15f,silver)
                ball(side*.93f,armY-.23f,.22f,.13f,.13f,.055f,blue)
                for(f in -1..1) ball(side*(.92f+f*.075f),armY-.34f,.17f,.048f,.105f,.05f,white)
            }
        }
        // Waist / hips and short articulated legs
        for(side in listOf(-1f,1f)){
            ball(side*.25f,-1.12f,0f,.24f,.24f,.24f,gold)
            stick(side*.25f,-1.15f,0f,side*.28f,-1.48f,0f,.175f,white)
            ball(side*.28f,-1.48f,.04f,.22f,.16f,.22f,silver)
            ball(side*.28f,-1.56f,.08f,.28f,.17f,.36f,blue)
            ball(side*.28f,-1.53f,.25f,.22f,.075f,.17f,cyan)
        }
        // Floating halo-like floor glow
        ball(0f,-1.83f,-.08f,1.05f,.035f,.30f,cyan)
    }

    private fun ball(x:Float,y:Float,z:Float,sx:Float,sy:Float,sz:Float,c:FloatArray){
        val m=FloatArray(16); Matrix.setIdentityM(m,0); Matrix.translateM(m,0,x,y,z); Matrix.scaleM(m,0,sx,sy,sz); draw(m,c)
    }
    private fun stick(x:Float,y:Float,z:Float,dx:Float,dy:Float,dz:Float,r:Float,c:FloatArray){
        val vx=dx-x; val vy=dy-y; val vz=dz-z
        val len=kotlin.math.sqrt(vx*vx+vy*vy+vz*vz).coerceAtLeast(.001f)
        val cx=(x+dx)/2f; val cy=(y+dy)/2f; val cz=(z+dz)/2f
        val nx=vx/len; val ny=(vy/len).coerceIn(-1f,1f); val nz=vz/len
        val axisX=nz; val axisZ=-nx
        val axisLength=kotlin.math.sqrt(axisX*axisX+axisZ*axisZ)
        val m=FloatArray(16)
        Matrix.setIdentityM(m,0)
        Matrix.translateM(m,0,cx,cy,cz)
        if(axisLength>.0001f){
            val angle=Math.toDegrees(kotlin.math.acos(ny.toDouble())).toFloat()
            Matrix.rotateM(m,0,angle,axisX/axisLength,0f,axisZ/axisLength)
        }
        Matrix.scaleM(m,0,r,len/2f+r*.55f,r)
        draw(m,c)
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
