package io.stardrip.zoneswitch;
interface IZoneService {
    int perform(int operation) = 1;
    void destroy() = 16777114;
}
