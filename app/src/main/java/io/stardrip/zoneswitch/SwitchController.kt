package io.stardrip.zoneswitch

import android.content.ComponentName
import android.content.Context
import android.content.ServiceConnection
import android.content.pm.PackageManager
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.SystemClock
import android.widget.Toast
import rikka.shizuku.Shizuku
import java.util.TimeZone
import java.util.concurrent.CountDownLatch
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

enum class Access { STOPPED, PERMISSION, READY }

object SwitchController {
    private val main = Handler(Looper.getMainLooper())
    private val worker = Executors.newSingleThreadExecutor()
    private var lastDone = -1000L
    var busy = false
        private set

    fun access(): Access = try {
        when {
            !Shizuku.pingBinder() -> Access.STOPPED
            Shizuku.checkSelfPermission() == PackageManager.PERMISSION_GRANTED -> Access.READY
            else -> Access.PERMISSION
        }
    } catch (_: RuntimeException) {
        Access.STOPPED
    }

    fun currentId(): String = TimeZone.getDefault().id

    // All three entry points run in the same process and enter here on the main thread.
    fun submit(context: Context, action: Action, done: (Outcome) -> Unit = {}) {
        check(Looper.myLooper() == Looper.getMainLooper())
        if (busy || SystemClock.elapsedRealtime() - lastDone < 650L) {
            done(Outcome.BUSY)
            return
        }
        val app = context.applicationContext
        busy = true
        worker.execute {
            val result = try {
                when (awaitAccess()) {
                    Access.STOPPED -> Outcome.UNAVAILABLE
                    Access.PERMISSION -> Outcome.NEED_ACCESS
                    Access.READY -> callService(app, action)
                }
            } catch (_: SecurityException) {
                Outcome.NEED_ACCESS
            } catch (_: Exception) {
                Outcome.CONNECT_FAILED
            }
            main.post {
                busy = false
                lastDone = SystemClock.elapsedRealtime()
                // Clear the process-local cache. Android also sends TIMEZONE_CHANGED to other apps.
                TimeZone.setDefault(null)
                try {
                    ZoneWidget.refresh(app, result.zoneId ?: currentId())
                    Toast.makeText(app, result.message, Toast.LENGTH_SHORT).show()
                } finally {
                    done(result)
                }
            }
        }
    }

    // On a cold start the Shizuku provider may still be waiting for its binder.
    private fun awaitAccess(): Access {
        if (access() == Access.READY) return Access.READY
        val ready = CountDownLatch(1)
        val listener = Shizuku.OnBinderReceivedListener { ready.countDown() }
        Shizuku.addBinderReceivedListenerSticky(listener)
        try {
            ready.await(1350, TimeUnit.MILLISECONDS)
        } finally {
            Shizuku.removeBinderReceivedListener(listener)
        }
        return access()
    }

    private fun callService(context: Context, action: Action): Outcome {
        val args = Shizuku.UserServiceArgs(ComponentName(context, ZoneUserService::class.java))
            .daemon(false)
            .processNameSuffix("zone")
            .debuggable(false)
            .version(BuildConfig.VERSION_CODE)
        val ready = CountDownLatch(1)
        val connection = object : ServiceConnection {
            @Volatile var bound: IBinder? = null
            override fun onServiceConnected(name: ComponentName, service: IBinder) {
                bound = service
                ready.countDown()
            }
            override fun onServiceDisconnected(name: ComponentName) {
                bound = null
                ready.countDown()
            }
        }
        Shizuku.bindUserService(args, connection)
        return try {
            if (!ready.await(4, TimeUnit.SECONDS)) return Outcome.CONNECT_FAILED
            val binder = connection.bound ?: return Outcome.CONNECT_FAILED
            val response = try {
                IZoneService.Stub.asInterface(binder).perform(action.code)
            } catch (_: android.os.RemoteException) {
                return Outcome.CHECK_SETTINGS
            }
            Outcome.entries.firstOrNull { it.code == response } ?: Outcome.CHECK_SETTINGS
        } finally {
            // Destroy the short-lived shell service, including when a bind times out.
            runCatching { Shizuku.unbindUserService(args, connection, true) }
        }
    }
}
