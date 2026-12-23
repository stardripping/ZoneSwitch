package io.stardrip.zoneswitch

import java.util.concurrent.TimeUnit
import kotlin.system.exitProcess

/**
 * Instantiated by Shizuku under the shell UID. Never registered as an Android service.
 * IPC accepts only four numeric operations. The client cannot supply commands, paths or IDs.
 */
class ZoneUserService : IZoneService.Stub() {
    @Synchronized
    override fun perform(operation: Int): Int {
        val action = Action.entries.firstOrNull { it.code == operation } ?: return Outcome.READ_FAILED.code
        return try {
            ZoneEngine(AndroidZonePort()).perform(action).code
        } catch (_: Exception) {
            Outcome.CHECK_SETTINGS.code
        }
    }

    override fun destroy() = exitProcess(0)
}

internal class AndroidZonePort : ZonePort {
    override fun zoneId(): String? = runShort("getprop", "persist.sys.timezone")?.takeIf { it.isNotBlank() }

    override fun automatic(): Boolean? {
        return when (runShort("cmd", "time_zone_detector", "is_auto_detection_enabled")) {
            "true" -> true
            "false" -> false
            else -> when (runShort("settings", "get", "global", "auto_time_zone")) {
                "1" -> true
                "0" -> false
                else -> null
            }
        }
    }

    override fun setAutomatic(enabled: Boolean) {
        val result = runShort("cmd", "time_zone_detector", "set_auto_detection_enabled", enabled.toString())
        // Older releases don't expose time_zone_detector. Keep auto_time untouched.
        if (result == null && automatic() != enabled) {
            runShort("settings", "put", "global", "auto_time_zone", if (enabled) "1" else "0")
        }
    }

    override fun setZone(id: String) {
        require(id == Zones.SG || id == Zones.NY)
        runShort("cmd", "alarm", "set-timezone", id)
    }

    // Each command is a short, fixed Android system utility with a bounded response.
    private fun runShort(name: String, vararg args: String): String? {
        return try {
            val process = ProcessBuilder("/system/bin/$name", *args).redirectErrorStream(true).start()
            try {
                if (!process.waitFor(1100, TimeUnit.MILLISECONDS)) {
                    process.destroyForcibly()
                    null
                } else if (process.exitValue() == 0) {
                    process.inputStream.bufferedReader().use { it.readText().trim() }
                } else null
            } finally {
                process.inputStream.close()
                process.outputStream.close()
                process.errorStream.close()
            }
        } catch (_: Exception) {
            null
        }
    }
}
