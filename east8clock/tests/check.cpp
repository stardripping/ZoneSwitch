#include "../src/face.h"
#include "../src/startup.h"
#include <cassert>
#include <cstdio>

using namespace clock8;

static SYSTEMTIME convert(WORD year, WORD month, WORD day, WORD hour, WORD minute, WORD second) {
    SYSTEMTIME utc{year, month, 0, day, hour, minute, second, 237};
    FILETIME ft{};
    assert(SystemTimeToFileTime(&utc, &ft));
    return beijingTime(ft);
}

static void calendarTests() {
    auto t = convert(2025, 12, 31, 15, 59, 59);
    assert(t.wYear == 2025 && t.wMonth == 12 && t.wDay == 31);
    assert(t.wHour == 23 && t.wMinute == 59 && t.wSecond == 59 && t.wMilliseconds == 237);
    t = convert(2025, 12, 31, 16, 0, 0);
    assert(t.wHour == 0 && t.wMinute == 0 && t.wDayOfWeek == 4);
    wchar_t date[48];
    formatDate(date, t);
    assert(std::wcscmp(date, L"2026年1月1日   ·   星期四") == 0);
    wchar_t caption[112];
    formatTitle(caption, t, false);
    assert(std::wcscmp(caption, L"北京时间 00:00  UTC+8  2026年1月1日   ·   星期四") == 0);
    formatTitle(caption, t, true);
    assert(std::wcsstr(caption, L"00:00:00  UTC+8"));
    t = convert(2024, 2, 28, 17, 2, 3);
    assert(t.wMonth == 2 && t.wDay == 29 && t.wHour == 1 && t.wDayOfWeek == 4);
    // America/New_York switches to daylight time at 07:00 UTC. UTC+8 must not jump.
    auto before = convert(2026, 3, 8, 6, 59, 59);
    auto after = convert(2026, 3, 8, 7, 0, 0);
    assert(before.wHour == 14 && after.wHour == 15 && after.wDayOfWeek == 0);
    assert(isNight(convert(2026, 7, 1, 21, 59, 59)));
    assert(!isNight(convert(2026, 7, 1, 22, 0, 0)));
    assert(!isNight(convert(2026, 7, 2, 9, 59, 59)));
    assert(isNight(convert(2026, 7, 2, 10, 0, 0)));
}

static void layoutTests() {
    auto normal = placement({0,0,1920,1040}, {}, 96, 1, true);
    assert(normal.left == 1570 && normal.right == 1902 && normal.top == 18 && normal.bottom == 178);
    auto left = placement({-1920,0,0,1080}, {-1880,1060}, 144, 1, false);
    assert(left.left == -1920 && left.bottom == 1080 && left.right - left.left == 498);
    auto tiny = placement({0,0,430,220}, {20,20}, 216, 2, false);
    assert(tiny.left == 0 && tiny.top == 0 && tiny.right == 430 && tiny.bottom == 207);
}

static void startupTests() {
    // Use a disposable link beside the test executable, never the real Startup folder.
    wchar_t exe[MAX_PATH]{};
    assert(GetModuleFileNameW(nullptr, exe, MAX_PATH));
    StartupLink link{std::wstring(exe) + L"-测试 时钟.lnk", exe};
    assert(link.state() == StartupLink::Off);
    assert(link.set(true) && link.state() == StartupLink::On);
    assert(link.set(true));
    StartupLink other{link.path, std::wstring(exe) + L".other"};
    assert(other.state() == StartupLink::Conflict);
    assert(!other.set(false) && !other.set(true));
    assert(link.state() == StartupLink::On);
    assert(link.set(false) && link.state() == StartupLink::Off);
    assert(link.set(false));
}

static void renderTests() {
    const CLSID png = {0x557cf406,0x1a04,0x11d3,{0x9a,0x73,0x00,0x00,0xf8,0x1e,0xf3,0x2e}};
    Frame frame;
    auto render = [&](const wchar_t* path, SYSTEMTIME t, int dpi, int size, bool seconds, bool hot) {
        auto r = placement({0,0,3840,2160}, {}, dpi, size, true);
        SIZE bounds{r.right - r.left, r.bottom - r.top};
        assert(frame.render(bounds, t, seconds, hot));
        auto bitmap = frame.bitmap();
        Color c;
        assert(bitmap.GetPixel(0,0,&c) == Ok && c.GetAlpha() < 5);
        assert(bitmap.GetPixel(bounds.cx/2,bounds.cy/2,&c) == Ok && c.GetAlpha() == 255);
        assert(bitmap.Save(path, &png, nullptr) == Ok);
    };
    render(L"build/day.png", convert(2026,12,24,3,48,23), 96, 1, true, false);
    render(L"build/night.png", convert(2026,9,6,15,59,59), 96, 1, true, false);
    render(L"build/large.png", convert(2026,10,21,0,8,8), 144, 2, true, false);
    render(L"build/small.png", convert(2026,12,31,16,0,0), 96, 0, false, true);
    render(L"build/hidpi.png", convert(2026,12,31,14,22,22), 192, 1, true, false);
    // Update the cached night face without reallocating or changing the theme.
    render(L"build/next.png", convert(2026,12,31,14,22,23), 192, 1, true, true);
}

int main() {
    assert(SUCCEEDED(CoInitializeEx(nullptr, COINIT_APARTMENTTHREADED)));
    GdiplusStartupInput config;
    ULONG_PTR token;
    assert(GdiplusStartup(&token, &config, nullptr) == Ok);
    calendarTests();
    layoutTests();
    startupTests();
    renderTests();
    GdiplusShutdown(token);
    CoUninitialize();
    puts("PASS: startup shortcut on/off, conflict protection, UTC+8, monitor layout and rendering");
}
