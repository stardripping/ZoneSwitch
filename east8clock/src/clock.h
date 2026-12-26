#pragma once

#include <windows.h>
#include <algorithm>
#include <cmath>
#include <cwchar>

namespace clock8 {

constexpr int panelWidth = 312, panelHeight = 140, pad = 10;
constexpr int scales[] = {80, 100, 130};
constexpr wchar_t weekdays[] = L"日一二三四五六";

// FILETIME is an absolute UTC instant. Do the offset before calendar conversion
// so the date and weekday also roll over at midnight in UTC+8.
inline SYSTEMTIME beijingTime(FILETIME utc) {
    ULARGE_INTEGER time{};
    time.LowPart = utc.dwLowDateTime;
    time.HighPart = utc.dwHighDateTime;
    time.QuadPart += 8ULL * 60 * 60 * 10000000;
    FILETIME shifted{time.LowPart, time.HighPart};
    SYSTEMTIME result{};
    FileTimeToSystemTime(&shifted, &result);
    return result;
}

inline bool isNight(const SYSTEMTIME& t) {
    return t.wHour < 6 || t.wHour >= 18;
}

inline RECT placement(RECT work, POINT center, int dpi, int size, bool reset) {
    constexpr int width = panelWidth + 2 * pad, height = panelHeight + 2 * pad;
    const double scale = std::min({dpi / 96.0 * scales[size] / 100.0,
                                   (work.right - work.left) / double(width),
                                   (work.bottom - work.top) / double(height)});
    const LONG w = std::lround(width * scale), h = std::lround(height * scale);
    const LONG margin = MulDiv(18, dpi, 96);
    const LONG x = std::clamp(reset ? work.right - w - margin : center.x - w / 2,
                              work.left, work.right - w);
    const LONG y = std::clamp(reset ? work.top + margin : center.y - h / 2,
                              work.top, work.bottom - h);
    return {x, y, x + w, y + h};
}

inline POINT midpoint(RECT r) {
    return {r.left + (r.right - r.left) / 2, r.top + (r.bottom - r.top) / 2};
}

inline void formatDate(wchar_t (&date)[48], const SYSTEMTIME& t) {
    std::swprintf(date, 48, L"%04d年%d月%d日   ·   星期%lc", t.wYear, t.wMonth, t.wDay,
                  weekdays[t.wDayOfWeek]);
}

inline void formatTitle(wchar_t (&caption)[112], const SYSTEMTIME& t, bool seconds) {
    wchar_t date[48], time[12];
    formatDate(date, t);
    std::swprintf(time, 12, seconds ? L"%02d:%02d:%02d" : L"%02d:%02d", t.wHour, t.wMinute, t.wSecond);
    std::swprintf(caption, 112, L"北京时间 %ls  UTC+8  %ls", time, date);
}

} // namespace clock8
