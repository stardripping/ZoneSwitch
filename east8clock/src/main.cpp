#include "face.h"
#include "startup.h"
#include <windowsx.h>
#include <shellscalingapi.h>
#include <shlobj.h>
#include <string>

namespace clock8 {
constexpr wchar_t className[] = L"EastEight.DesktopClock.1";
constexpr wchar_t title[] = L"东八区时钟";
constexpr UINT bringBack = WM_APP + 1, relayout = WM_APP + 2;
enum Command : UINT { Pin = 1, Seconds, Small, Medium, Large, Reset, AutoStart, Exit };

// Don't write to the program directory or require administrator permissions.
// The settings file is created only after the user changes a setting or moves the clock.
struct Settings {
    POINT center{LONG_MAX, LONG_MAX};
    int size = 1;
    bool pinned = false, seconds = true;
    std::wstring directory, file;

    Settings() {
        wchar_t path[MAX_PATH];
        if (FAILED(SHGetFolderPathW(nullptr, CSIDL_LOCAL_APPDATA, nullptr, 0, path))) return;
        directory = std::wstring(path) + L"\\East8Clock";
        file = directory + L"\\settings.ini";
        auto read = [&](LPCWSTR key, int fallback) {
            return int(GetPrivateProfileIntW(L"Clock", key, fallback, file.c_str()));
        };
        center = {read(L"CenterX", LONG_MAX), read(L"CenterY", LONG_MAX)};
        size = std::clamp(read(L"Size", 1), 0, 2);
        pinned = read(L"Pinned", 0) == 1;
        seconds = read(L"Seconds", 1) != 0;
    }

    void save() const {
        if (file.empty()) return;
        CreateDirectoryW(directory.c_str(), nullptr);
        auto write = [&](LPCWSTR key, LONG value) {
            wchar_t text[16];
            std::swprintf(text, 16, L"%ld", value);
            WritePrivateProfileStringW(L"Clock", key, text, file.c_str());
        };
        write(L"CenterX", center.x);
        write(L"CenterY", center.y);
        write(L"Size", size);
        write(L"Pinned", pinned);
        write(L"Seconds", seconds);
    }
};

class Widget {
    HWND window = nullptr;
    Settings settings;
    Frame frame;
    bool moving = false, hot = false, desktopActive = false;
    SYSTEMTIME lastPaint{};

    RECT bounds() const {
        RECT r{};
        GetWindowRect(window, &r);
        return r;
    }

    void raise() const {
        SetWindowPos(window, settings.pinned ? HWND_TOPMOST : HWND_NOTOPMOST,
                     0, 0, 0, 0, SWP_NOSIZE | SWP_NOMOVE | SWP_NOACTIVATE | SWP_SHOWWINDOW);
        if (!settings.pinned) {
            SetWindowPos(window, HWND_TOP, 0, 0, 0, 0, SWP_NOSIZE | SWP_NOMOVE | SWP_NOACTIVATE);
        }
    }

    // Show Desktop can place normal tool windows behind the shell. Raise just
    // once on a switch to the desktop, never continuously over other programs.
    void onDesktopSwitch() {
        HWND foreground = GetForegroundWindow();
        wchar_t name[32]{};
        if (foreground) GetClassNameW(foreground, name, 32);
        const bool desktop = !lstrcmpW(name, L"Progman") || !lstrcmpW(name, L"WorkerW");
        if (desktop && !desktopActive && !settings.pinned && !moving) raise();
        desktopActive = desktop;
    }

    bool paint(const RECT& r, bool tick = false) {
        FILETIME now;
        GetSystemTimeAsFileTime(&now);
        const auto t = beijingTime(now);
        // Re-read the system clock and align to the next second, rather than
        // incrementing a counter that can drift after sleep or a busy frame.
        SetTimer(window, 1, 1002 - t.wMilliseconds, nullptr);
        if (tick && !settings.seconds && lastPaint.wMinute == t.wMinute && lastPaint.wHour == t.wHour &&
            lastPaint.wDay == t.wDay && lastPaint.wMonth == t.wMonth && lastPaint.wYear == t.wYear) return true;
        if (!frame.render({r.right - r.left, r.bottom - r.top}, t, settings.seconds, hot) ||
            !frame.display(window, {r.left, r.top})) return false;
        lastPaint = t;
        wchar_t caption[112];
        formatTitle(caption, t, settings.seconds);
        SetWindowTextW(window, caption);
        return true;
    }

    bool position(bool reset = false) {
        HMONITOR screen = MonitorFromPoint(settings.center, MONITOR_DEFAULTTONULL);
        if (reset || !screen || settings.center.x == LONG_MAX || settings.center.y == LONG_MAX) {
            reset = true;
            screen = MonitorFromPoint({0, 0}, MONITOR_DEFAULTTOPRIMARY);
        }
        MONITORINFO monitor{};
        monitor.cbSize = sizeof(monitor);
        if (!GetMonitorInfoW(screen, &monitor)) return false;
        UINT dx = 96, dy = 96;
        GetDpiForMonitor(screen, MDT_EFFECTIVE_DPI, &dx, &dy);
        RECT r = placement(monitor.rcWork, settings.center, dx, settings.size, reset);
        settings.center = midpoint(r);
        return paint(r);
    }

    void hover(bool value) {
        if (hot == value) return;
        hot = value;
        if (hot) {
            TRACKMOUSEEVENT tracking{sizeof(tracking), TME_LEAVE, window, 0};
            TrackMouseEvent(&tracking);
        }
        paint(bounds());
    }

    void menu(POINT pt) {
        hover(false);
        HMENU popup = CreatePopupMenu();
        HMENU sizes = CreatePopupMenu();
        AppendMenuW(sizes, MF_STRING, Small, L"小号　80%");
        AppendMenuW(sizes, MF_STRING, Medium, L"标准　100%");
        AppendMenuW(sizes, MF_STRING, Large, L"大号　130%");
        CheckMenuRadioItem(sizes, Small, Large, Small + settings.size, MF_BYCOMMAND);
        AppendMenuW(popup, settings.pinned ? MF_CHECKED : MF_STRING, Pin, L"始终置顶");
        AppendMenuW(popup, settings.seconds ? MF_CHECKED : MF_STRING, Seconds, L"显示秒数");
        AppendMenuW(popup, MF_POPUP, reinterpret_cast<UINT_PTR>(sizes), L"时钟大小");
        AppendMenuW(popup, MF_STRING, Reset, L"重置位置");
        AppendMenuW(popup, MF_SEPARATOR, 0, nullptr);
        const auto startup = StartupLink::current();
        const bool enabled = startup.state() == StartupLink::On;
        AppendMenuW(popup, enabled ? MF_CHECKED : MF_STRING, AutoStart, L"开机自动启动");
        AppendMenuW(popup, MF_STRING, Exit, L"退出时钟");
        SetForegroundWindow(window);
        const int command = TrackPopupMenu(popup, TPM_RETURNCMD | TPM_RIGHTBUTTON | TPM_NONOTIFY,
                                           pt.x, pt.y, 0, window, nullptr);
        DestroyMenu(popup);
        switch (command) {
        case Pin: settings.pinned = !settings.pinned; raise(); break;
        case Seconds: settings.seconds = !settings.seconds; break;
        case Small: case Medium: case Large: settings.size = command - Small; break;
        case Reset: break;
        case AutoStart:
            if (!startup.set(!enabled)) {
                const auto error = startup.state() == StartupLink::Conflict
                    ? L"启动文件夹里有同名快捷方式，但它不指向当前时钟。请按 Win+R，输入 shell:startup 检查。"
                    : L"无法更改开机自动启动设置，请检查当前用户的启动文件夹权限。";
                MessageBoxW(window, error, title, MB_ICONWARNING);
            }
            return;
        case Exit: DestroyWindow(window); return;
        default: return;
        }
        position(command == Reset);
        settings.save();
    }

    LRESULT handle(UINT msg, WPARAM wp, LPARAM lp) {
        const POINT mouse{GET_X_LPARAM(lp), GET_Y_LPARAM(lp)};
        switch (msg) {
        case WM_TIMER:
            if (wp == 1) {
                onDesktopSwitch();
                paint(bounds(), true);
            }
            return 0;
        case WM_TIMECHANGE:
        case WM_POWERBROADCAST:
            paint(bounds());
            return TRUE;
        case WM_SETTINGCHANGE:
        case WM_DISPLAYCHANGE:
        case WM_DPICHANGED:
            if (!moving) PostMessageW(window, relayout, 0, 0);
            return 0;
        case relayout:
            if (!moving) position();
            return 0;
        case bringBack:
            position();
            raise();
            return 0;
        case WM_NCHITTEST: {
            RECT r = bounds();
            int x = MulDiv(mouse.x - r.left, panelWidth + 2 * pad, r.right - r.left) - pad;
            int y = MulDiv(mouse.y - r.top, panelHeight + 2 * pad, r.bottom - r.top) - pad;
            if (x < 0 || y < 0 || x >= panelWidth || y >= panelHeight) return HTTRANSPARENT;
            if (x >= 269 && x <= 303 && y >= 7 && y <= 41) return HTCLIENT;
            return HTCAPTION; // let Windows handle dragging, capture and cancellation
        }
        case WM_ENTERSIZEMOVE: moving = true; return 0;
        case WM_EXITSIZEMOVE: {
            moving = false;
            const POINT center = midpoint(bounds());
            if (center.x != settings.center.x || center.y != settings.center.y) {
                settings.center = center;
                position();
                settings.save();
            }
            return 0;
        }
        case WM_SETCURSOR:
            if (LOWORD(lp) == HTCLIENT) {
                SetCursor(LoadCursorW(nullptr, IDC_HAND));
                return TRUE;
            }
            break;
        case WM_MOUSEMOVE: hover(true); return 0;
        case WM_MOUSELEAVE: hover(false); return 0;
        case WM_NCMOUSEMOVE: hover(false); break;
        case WM_NCRBUTTONDOWN: return 0;
        case WM_NCRBUTTONUP: menu(mouse); return 0;
        case WM_CONTEXTMENU: menu(lp == -1 ? midpoint(bounds()) : mouse); return 0;
        case WM_LBUTTONUP:
        case WM_RBUTTONUP: {
            POINT pt = mouse;
            ClientToScreen(window, &pt);
            menu(pt);
            return 0;
        }
        case WM_SYSCOMMAND:
            if ((wp & 0xfff0) == SC_MINIMIZE) return 0;
            break;
        case WM_DESTROY:
            KillTimer(window, 1);
            PostQuitMessage(0);
            return 0;
        }
        return DefWindowProcW(window, msg, wp, lp);
    }

    static LRESULT CALLBACK proc(HWND hwnd, UINT msg, WPARAM wp, LPARAM lp) {
        auto self = reinterpret_cast<Widget*>(GetWindowLongPtrW(hwnd, GWLP_USERDATA));
        if (msg == WM_NCCREATE) {
            self = static_cast<Widget*>(reinterpret_cast<CREATESTRUCTW*>(lp)->lpCreateParams);
            self->window = hwnd;
            SetWindowLongPtrW(hwnd, GWLP_USERDATA, reinterpret_cast<LONG_PTR>(self));
        }
        return self ? self->handle(msg, wp, lp) : DefWindowProcW(hwnd, msg, wp, lp);
    }

public:
    int run(HINSTANCE instance) {
        WNDCLASSW wc{};
        wc.hInstance = instance;
        wc.lpszClassName = className;
        wc.lpfnWndProc = proc;
        wc.hIcon = LoadIconW(instance, MAKEINTRESOURCEW(1));
        wc.hCursor = LoadCursorW(nullptr, IDC_ARROW);
        if (!RegisterClassW(&wc)) return 1;
        if (!CreateWindowExW(WS_EX_LAYERED | WS_EX_TOOLWINDOW, className, title, WS_POPUP,
                             0, 0, 1, 1, nullptr, nullptr, instance, this)) return 1;
        if (!position()) {
            DestroyWindow(window);
            return 1;
        }
        raise();
        MSG msg{};
        while (GetMessageW(&msg, nullptr, 0, 0) > 0) {
            TranslateMessage(&msg);
            DispatchMessageW(&msg);
        }
        return 0;
    }
};
} // namespace clock8

int WINAPI wWinMain(HINSTANCE instance, HINSTANCE, PWSTR, int) {
    using namespace clock8;
    if (HWND existing = FindWindowW(className, nullptr)) {
        PostMessageW(existing, bringBack, 0, 0);
        return 0;
    }
    const HRESULT com = CoInitializeEx(nullptr, COINIT_APARTMENTTHREADED);
    GdiplusStartupInput config;
    ULONG_PTR token;
    int status = 1;
    if (GdiplusStartup(&token, &config, nullptr) == Ok) {
        status = Widget().run(instance);
        GdiplusShutdown(token);
    }
    if (SUCCEEDED(com)) CoUninitialize();
    if (status) {
        MessageBoxW(nullptr, L"无法创建桌面时钟，请检查 Windows 显示环境后重试。", title, MB_ICONERROR);
    }
    return status;
}
