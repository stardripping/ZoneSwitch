# The Shizuku server creates the service in a separate process by its class name.
-keep class io.stardrip.zoneswitch.ZoneUserService { *; }
-keep class io.stardrip.zoneswitch.IZoneService** { *; }
