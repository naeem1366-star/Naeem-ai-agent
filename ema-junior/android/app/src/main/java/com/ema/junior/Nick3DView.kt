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

/** Lightweight native GLES2 3D head for Nick. Only the mouth animates while speaking. */
class Nick3DView(context: Context) : GLSurfaceView(context) {
    private val nickRenderer = NickRenderer()
    init {
        // GLSurfaceView requires EGL configuration before setRenderer().
        // Calling setEGLConfigChooser after setRenderer can throw and crash
        // the app when the mentor screen is opened after authentication.
        setEGLContextClientVersion(2)
        setEGLConfigChooser(8, 8, 8, 8, 16, 0)
        holder.setFormat(android.graphics.PixelFormat.TRANSLUCENT)
        setZOrderOnTop(false)
        setZOrderMediaOverlay(true)
        setRenderer(nickRenderer)
        renderMode = RENDERMODE_CONTINUOUSLY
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
    private val dark = floatArrayOf(.008f,.022f,.06f,1f)
    private val cyan = floatArrayOf(.025f,.68f,1f,1f)
    private val blue = floatArrayOf(.025f,.19f,.52f,1f)
    private val gold = floatArrayOf(.96f,.66f,.12f,1f)
    private val black = floatArrayOf(.003f,.009f,.025f,1f)
    private val eyeBlue = floatArrayOf(.025f,.52f,1f,1f)
    private val start = System.nanoTime()

    override fun onSurfaceCreated(gl: GL10?, config: EGLConfig?) {
        GLES20.glClearColor(0f,0f,0f,0f)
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
        Matrix.setIdentityM(modelMatrix,0)
        // Keep Nick's head still; the mouth is the only animated feature.
        Matrix.translateM(modelMatrix,0,0f,-.56f,0f)

        // Sculpted white-and-blue head shell with no body or backing plate.
        ball(0f,.78f,0f,.91f,.86f,.69f,white)
        ball(0f,.79f,.565f,.74f,.57f,.155f,blue)
        ball(0f,.79f,.665f,.68f,.51f,.115f,dark)
        ball(0f,.79f,.735f,.61f,.445f,.065f,black)
        // Crown detail and ear modules.
        ball(0f,1.40f,.02f,.48f,.12f,.48f,blue)
        ball(0f,1.43f,.04f,.36f,.07f,.38f,cyan)
        for (side in listOf(-1f,1f)) {
            ball(side*.91f,.72f,0f,.25f,.42f,.28f,blue)
            ball(side*1.00f,.72f,.06f,.19f,.34f,.24f,dark)
            ball(side*1.06f,.72f,.08f,.12f,.26f,.19f,cyan)
            ball(side*1.105f,.72f,.09f,.055f,.18f,.13f,blue)
        }
        // Large friendly cyan eyes; they remain still while Nick speaks.
        for (side in listOf(-1f,1f)) {
            ball(side*.37f,.91f,.785f,.255f,.285f,.095f,silver)
            ball(side*.37f,.91f,.855f,.205f,.235f,.075f,black)
            ball(side*.37f,.91f,.914f,.145f,.17f,.045f,eyeBlue)
            ball(side*.37f,.91f,.95f,.075f,.095f,.025f,black)
            ball(side*.32f,1.00f,.985f,.045f,.05f,.018f,cyan)
            ball(side*.37f,1.27f,.80f,.25f,.055f,.055f,dark)
            ball(side*.57f,.52f,.82f,.075f,.055f,.035f,cyan)
        }
        // Mouth opens and closes naturally with the speech cadence.
        val syllable = if (speaking) sin(t*10.5).toFloat().coerceAtLeast(0f) else 0f
        val mouthHeight = if (speaking) .035f + syllable*.17f else .018f
        ball(0f,.435f,.865f,.17f,mouthHeight,.05f,black)
        if (speaking) {
            ball(0f,.395f-syllable*.045f,.885f,.135f,.035f+syllable*.025f,.045f,blue)
        } else {
            ball(0f,.425f,.91f,.105f,.014f,.012f,cyan)
        }
        // Compact white-and-blue torso, chest emblem and articulated arms.
        ball(0f,-.58f,-.04f,.62f,.76f,.43f,white)
        ball(0f,-.55f,.365f,.46f,.53f,.13f,blue)
        ball(0f,-.55f,.475f,.35f,.40f,.065f,dark)
        ball(0f,-.54f,.535f,.19f,.23f,.035f,cyan)
        ball(0f,-1.34f,-.02f,.43f,.28f,.36f,silver)
        ball(0f,-1.34f,.30f,.29f,.19f,.10f,gold)
        for (side in listOf(-1f,1f)) {
            ball(side*.62f,-.38f,0f,.25f,.28f,.28f,blue)
            stick(side*.67f,-.42f,0f,side*.93f,-1.03f,.02f,.19f,white)
            ball(side*.93f,-1.03f,.02f,.20f,.21f,.20f,cyan)
            stick(side*.93f,-1.08f,.02f,side*1.08f,-1.55f,.10f,.15f,white)
            ball(side*1.08f,-1.62f,.13f,.19f,.22f,.17f,blue)
            ball(side*1.08f,-1.66f,.25f,.13f,.15f,.08f,gold)
            stick(side*.22f,-1.47f,0f,side*.25f,-2.16f,0f,.22f,white)
            ball(side*.25f,-2.18f,.02f,.24f,.22f,.25f,blue)
            stick(side*.25f,-2.20f,.02f,side*.27f,-2.62f,.03f,.17f,white)
            ball(side*.28f,-2.73f,.16f,.31f,.16f,.43f,dark)
            ball(side*.28f,-2.70f,.40f,.25f,.07f,.13f,cyan)
        }
        // Small floating antenna, fixed in place.
        stick(0f,1.48f,0f,-.10f,.42f,0f,.045f,gold)
        ball(0f,1.94f,0f,.11f,.11f,.11f,cyan)
        ball(0f,1.94f,.065f,.045f,.045f,.045f,cyan)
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
