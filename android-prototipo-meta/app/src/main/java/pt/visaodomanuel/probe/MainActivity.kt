package pt.visaodomanuel.probe

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.os.Bundle
import android.speech.tts.TextToSpeech
import android.view.View
import android.view.WindowManager
import android.view.accessibility.AccessibilityManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import androidx.lifecycle.lifecycleScope
import com.meta.wearable.dat.camera.Camera
import com.meta.wearable.dat.camera.addCamera
import com.meta.wearable.dat.camera.types.StreamConfiguration
import com.meta.wearable.dat.camera.types.VideoQuality
import com.meta.wearable.dat.camera.types.StreamState
import com.meta.wearable.dat.core.Wearables
import com.meta.wearable.dat.core.selectors.AutoDeviceSelector
import com.meta.wearable.dat.core.session.DeviceSession
import com.meta.wearable.dat.core.session.DeviceSessionState
import com.meta.wearable.dat.core.types.Permission
import com.meta.wearable.dat.core.types.PermissionStatus
import com.meta.wearable.dat.core.types.RegistrationState
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.collect
import kotlinx.coroutines.launch
import java.util.Locale

class MainActivity : ComponentActivity() {
    private lateinit var status: TextView
    private lateinit var connect: Button
    private lateinit var check: Button
    private lateinit var stop: Button
    private var tts: TextToSpeech? = null
    private var ttsReady = false
    private var initialized = false
    private var registered = false
    private var busy = false
    private var cameraPermissionPending = false
    private var deviceCount = 0
    private var session: DeviceSession? = null
    private var camera: Camera? = null
    private var epoch = 0
    private val probeJobs = mutableListOf<Job>()
    private val bluetooth = registerForActivityResult(ActivityResultContracts.RequestPermission()) { allowed ->
        if (allowed) initializeAndRegister()
        else publish("Permissão de dispositivos próximos recusada. Podes tentar novamente.")
    }
    private val cameraPermission = registerForActivityResult(Wearables.RequestPermissionContract()) { result ->
        if (!cameraPermissionPending) return@registerForActivityResult
        cameraPermissionPending = false
        if (result.getOrDefault(PermissionStatus.Denied) == PermissionStatus.Granted) startProbe()
        else finishProbe("A Meta não concedeu acesso à câmara dos óculos.")
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val column = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(32, 32, 32, 32) }
        fun label(value: String, size: Float) = TextView(this).apply { text = value; textSize = size }
        fun button(value: String, action: () -> Unit) = Button(this).apply {
            text = value; isAllCaps = false; minHeight = 56 * resources.displayMetrics.density.toInt()
            setOnClickListener { action() }; column.addView(this)
        }
        column.addView(label("Visão do Manuel — Teste Meta", 24f).apply { isAccessibilityHeading = true })
        column.addView(label("Teste experimental da câmara dos óculos. As imagens não são guardadas nem enviadas à Groq. Não é uma aplicação de navegação.", 16f))
        status = label("Usa primeiro Ligar à Meta.", 18f).apply {
            accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_POLITE
        }
        column.addView(status)
        connect = button("Ligar à Meta") { requestBluetooth() }
        check = button("Testar câmara dos óculos") { requestCamera() }
        stop = button("Parar teste") { finishProbe("Teste interrompido. Câmara desligada.") }
        button("Ouvir estado") { speak(status.text.toString()) }
        setContentView(ScrollView(this).apply { addView(column) })
        tts = TextToSpeech(this) { result ->
            if (result == TextToSpeech.SUCCESS) {
                val languageResult = tts?.setLanguage(Locale.forLanguageTag("pt-PT"))
                ttsReady = languageResult != null && languageResult >= TextToSpeech.LANG_AVAILABLE
            }
        }
        refreshButtons()
    }

    private fun publish(message: String) {
        status.text = message
        val accessibility = getSystemService(Context.ACCESSIBILITY_SERVICE) as AccessibilityManager
        if (!accessibility.isTouchExplorationEnabled) speak(message)
    }
    private fun speak(message: String) {
        if (ttsReady) tts?.speak(message, TextToSpeech.QUEUE_FLUSH, null, "probe-status")
        else status.announceForAccessibility(message)
    }
    private fun refreshButtons() {
        connect.isEnabled = !busy
        check.isEnabled = initialized && registered && deviceCount > 0 && !busy
        stop.isEnabled = busy
    }
    private fun requestBluetooth() {
        if (busy) return
        if (checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED)
            initializeAndRegister()
        else bluetooth.launch(Manifest.permission.BLUETOOTH_CONNECT)
    }
    private fun initializeAndRegister() {
        if (initialized) {
            if (registered) publish("Aplicação ligada à Meta. Óculos encontrados: $deviceCount. Se disponíveis, testa a câmara.")
            else Wearables.startRegistration(this)
            return
        }
        Wearables.initialize(this).fold(onSuccess = {
            initialized = true
            lifecycleScope.launch {
                Wearables.registrationState.collect { state ->
                    registered = state == RegistrationState.REGISTERED
                    refreshButtons()
                    if (!busy) {
                        if (registered) publish("Registo Meta concluído. Óculos encontrados: $deviceCount.")
                        else if (state == RegistrationState.REGISTERING) publish("Conclui a autorização na aplicação Meta AI.")
                    }
                }
            }
            lifecycleScope.launch {
                Wearables.devices.collect { devices ->
                    deviceCount = devices.size
                    refreshButtons()
                    if (registered && !busy) publish(if (deviceCount > 0)
                        "Óculos encontrados: $deviceCount. Podes testar a câmara."
                        else "Nenhum dispositivo Meta disponível. Confirma a ligação e o modo de programador.")
                }
            }
            if (Wearables.registrationState.value == RegistrationState.REGISTERED) {
                registered = true
                refreshButtons()
                publish("Já registado na Meta. A procurar óculos.")
            } else {
                publish("Autoriza esta aplicação na Meta AI.")
                Wearables.startRegistration(this)
            }
        }, onFailure = { error, _ -> publish("Não foi possível iniciar a Meta: ${error.description}") })
    }
    private fun requestCamera() {
        if (!registered || busy) return
        busy = true
        refreshButtons()
        publish("A verificar a autorização para a câmara dos óculos.")
        val run = ++epoch
        probeJobs += lifecycleScope.launch {
            Wearables.checkPermissionStatus(Permission.CAMERA).fold(onSuccess = { permission ->
                if (epoch == run) {
                    if (permission == PermissionStatus.Granted) startProbe()
                    else {
                        cameraPermissionPending = true
                        publish("A Meta vai pedir autorização para a câmara dos óculos.")
                        cameraPermission.launch(Permission.CAMERA)
                    }
                }
            }, onFailure = { error, _ ->
                if (epoch == run) finishProbe("Não foi possível verificar a autorização: ${error.description}")
            })
        }
    }
    private fun startProbe() {
        if (!busy) return
        val run = epoch
        publish("A ligar à câmara dos óculos. Aguarda até quarenta e cinco segundos.")
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        probeJobs += lifecycleScope.launch {
            delay(45_000)
            if (epoch == run) finishProbe("Não foram recebidas imagens suficientes. A compatibilidade não está confirmada.")
        }
        Wearables.createSession(AutoDeviceSelector()).fold(onSuccess = { created ->
            session = created
            probeJobs += lifecycleScope.launch {
                created.errors.collect { error ->
                    if (epoch == run) finishProbe("Erro de ligação aos óculos: ${error.description}")
                }
            }
            probeJobs += lifecycleScope.launch {
                var started = false
                created.state.collect { state ->
                    if (epoch != run) return@collect
                    if (state == DeviceSessionState.STARTED && !started) {
                        started = true
                        attachCamera(created, run)
                    } else if (started && state == DeviceSessionState.STOPPED) {
                        finishProbe("A ligação aos óculos terminou antes da confirmação.")
                    }
                }
            }
            created.start()
        }, onFailure = { error, _ ->
            if (epoch == run) finishProbe("Não foi possível criar a sessão: ${error.description}")
        })
    }
    private fun attachCamera(current: DeviceSession, run: Int) {
        if (epoch != run) return
        // The SDK decodes YUV frames. No photo is stored or sent, no phone camera is used.
        current.addCamera(StreamConfiguration(videoQuality = VideoQuality.LOW, frameRate = 7, compressVideo = false))
            .fold(onSuccess = { added ->
                camera = added
                val stream = added.stream
                val evidence = FrameEvidence()
                probeJobs += lifecycleScope.launch {
                    stream.videoStream.collect { frame ->
                        if (epoch == run && evidence.observe(frame.width, frame.height,
                                frame.buffer.remaining(), frame.presentationTimeUs, frame.isCompressed, frame.isCodecConfig)) {
                            finishProbe("Sucesso. Recebi ${evidence.count} imagens descodificadas da câmara dos óculos. Resolução ${frame.width} por ${frame.height}. Câmara desligada. As imagens não foram guardadas nem enviadas.")
                        }
                    }
                }
                probeJobs += lifecycleScope.launch {
                    stream.errorStream.collect { error ->
                        if (epoch == run) finishProbe("Erro da câmara: ${error.description}")
                    }
                }
                probeJobs += lifecycleScope.launch {
                    var active = false
                    stream.state.collect { state ->
                        if (state == StreamState.STREAMING) active = true
                        if (epoch == run && (state == StreamState.CLOSED || (active && state == StreamState.STOPPED))) {
                            finishProbe("A transmissão terminou antes de receber as imagens necessárias.")
                        }
                    }
                }
                stream.start().onFailure { error, _ ->
                    if (epoch == run) finishProbe("Não foi possível iniciar a transmissão: ${error.description}")
                }
            }, onFailure = { error, _ ->
                if (epoch == run) finishProbe("A câmara dos óculos não ficou disponível: ${error.description}")
            })
    }
    private fun finishProbe(message: String) {
        epoch++
        cameraPermissionPending = false
        probeJobs.forEach { it.cancel() }
        probeJobs.clear()
        runCatching { camera?.close() }
        camera = null
        runCatching { session?.stop() }
        session = null
        busy = false
        window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        refreshButtons()
        publish(message)
    }
    override fun onStop() {
        // The permission contract temporarily opens Meta AI. Keep that specific flow alive.
        if (session != null) finishProbe("Teste parado ao sair da aplicação.")
        super.onStop()
    }
    override fun onDestroy() {
        if (busy) finishProbe("Teste parado.")
        tts?.shutdown()
        super.onDestroy()
    }
}
