#pragma once

#include "clock.h"
#include <objidl.h>
#include <gdiplus.h>
#include <shlwapi.h>
#include <cstring>
#include <vector>

namespace clock8 {
using namespace Gdiplus;

// Rasterize the illustration only on a resize or a day/night change.
inline bool background(Bitmap& target, bool night) {
    HRSRC resource = FindResourceW(nullptr, MAKEINTRESOURCEW(night ? 102 : 101), RT_RCDATA);
    if (!resource) return false;
    auto bytes = static_cast<const BYTE*>(LockResource(LoadResource(nullptr, resource)));
    if (!bytes) return false;
    IStream* stream = SHCreateMemStream(bytes, SizeofResource(nullptr, resource));
    if (!stream) return false;
    bool ok = false;
    {
        Bitmap image(stream);
        Graphics g(&target);
        g.SetCompositingMode(CompositingModeSourceCopy);
        g.SetInterpolationMode(InterpolationModeHighQualityBicubic);
        g.SetPixelOffsetMode(PixelOffsetModeHalf);
        ok = image.GetLastStatus() == Ok &&
             g.DrawImage(&image, 0, 0, int(target.GetWidth()), int(target.GetHeight())) == Ok;
    }
    stream->Release();
    return ok;
}

inline void drawTime(Bitmap& target, const SYSTEMTIME& t, bool seconds, bool hot) {
    Graphics g(&target);
    g.SetSmoothingMode(SmoothingModeAntiAlias);
    g.SetTextRenderingHint(TextRenderingHintAntiAliasGridFit);
    g.ScaleTransform(float(target.GetWidth()) / (panelWidth + 2 * pad),
                     float(target.GetHeight()) / (panelHeight + 2 * pad));
    g.TranslateTransform(pad, pad);

    const bool night = isNight(t);
    const Color gold = night ? Color(150, 214, 255) : Color(255, 201, 125);
    SolidBrush accent(gold), white(Color(249, 252, 255)), muted(Color(200, 219, 230));
    FontFamily chinese(L"Microsoft YaHei UI"), digits(L"Segoe UI Semibold");
    const FontFamily* ui = chinese.IsAvailable() ? &chinese : FontFamily::GenericSansSerif();
    const FontFamily* numeral = digits.IsAvailable() ? &digits : FontFamily::GenericSansSerif();
    Font heading(ui, 14, FontStyleBold, UnitPixel);
    Font zone(numeral, 12.5f, FontStyleRegular, UnitPixel);
    Font calendar(ui, 14, FontStyleRegular, UnitPixel);
    StringFormat label(StringFormat::GenericTypographic());
    label.SetLineAlignment(StringAlignmentCenter);
    label.SetFormatFlags(label.GetFormatFlags() | StringFormatFlagsNoWrap);

    // A small zone marker, not a second (potentially conflicting) dial.
    if (night) {
        GraphicsPath moon(FillModeWinding);
        moon.AddArc(20.f, 16.5f, 16.f, 16.f, 6.f, 252.f);
        moon.AddBezier(26.34f, 16.67f, 24.75f, 22.4f, 29.8f, 27.41f, 35.95f, 25.34f);
        moon.CloseFigure();
        g.FillPath(&accent, &moon);
        g.FillEllipse(&accent, 32.f, 17.5f, 2.6f, 2.6f);
    } else {
        Pen ray(gold, 1.55f);
        ray.SetLineCap(LineCapRound, LineCapRound, DashCapRound);
        g.FillEllipse(&accent, 24.f, 20.5f, 9.f, 9.f);
        for (int i = 0; i < 8; ++i) {
            const float x = std::cos(i * .78539816f), y = std::sin(i * .78539816f);
            g.DrawLine(&ray, 28.5f + 6.8f*x, 25 + 6.8f*y, 28.5f + 8.6f*x, 25 + 8.6f*y);
        }
    }
    g.DrawString(L"北京时间", -1, &heading, PointF(45, 24.5f), &label, &white);
    Pen divider(Color(95, 203, 222, 235), 1);
    g.DrawLine(&divider, 113.5f, 19.f, 113.5f, 31.f);
    g.DrawString(L"UTC+8", -1, &zone, PointF(125, 24.5f), &label, &muted);

    // Each digit has a fixed slot. The clock never shifts as the seconds change.
    StringFormat number(StringFormat::GenericTypographic());
    number.SetAlignment(StringAlignmentCenter);
    const float ascent = float(numeral->GetCellAscent(FontStyleRegular)) /
                         numeral->GetEmHeight(FontStyleRegular);
    auto pair = [&](int value, float x, float step, float em, const Brush& brush) {
        Font font(numeral, em, FontStyleRegular, UnitPixel);
        wchar_t text[] = {wchar_t(L'0' + value / 10), wchar_t(L'0' + value % 10)};
        for (int i = 0; i < 2; ++i) {
            const PointF pos(x + i * step, 91.f - em * ascent);
            g.DrawString(text + i, 1, &font, pos, &number, &brush);
        }
    };
    const float step = seconds ? 32.f : 35.f;
    const float em = seconds ? 60.f : 64.f;
    const float colon = 18.f + 2.25f * step;
    pair(t.wHour, 18 + step / 2, step, em, white);
    for (float y : {60.5f, 79.5f}) g.FillEllipse(&white, colon - 3.6f, y-3.6f, 7.2f, 7.2f);
    pair(t.wMinute, colon + .75f * step, step, em, white);
    if (seconds) pair(t.wSecond, 182.f, 17.f, 30.f, accent);

    wchar_t date[48];
    formatDate(date, t);
    g.DrawString(date, -1, &calendar, PointF(20, 114.5f), &label, &muted);

    SolidBrush menu(Color(hot ? 255 : 199, 245, 251, 255));
    if (hot) {
        SolidBrush hover(Color(95, 7, 22, 40));
        g.FillEllipse(&hover, 272, 10, 28, 28);
    }
    for (int x : {280, 286, 292}) g.FillEllipse(&menu, x-1.5f, 22.5f, 3.f, 3.f);
}

// A premultiplied, top-down DIB is both our drawing surface and the alpha
// source for UpdateLayeredWindow. Its transparent corners need no region hacks.
class Frame {
    HDC dc_ = CreateCompatibleDC(nullptr);
    HBITMAP dib_ = nullptr;
    HGDIOBJ old_ = nullptr;
    void* pixels_ = nullptr;
    SIZE size_{};
    std::vector<BYTE> base_;
    bool night_ = false;

    bool resize(SIZE size) {
        BITMAPINFO info{};
        info.bmiHeader.biSize = sizeof(BITMAPINFOHEADER);
        info.bmiHeader.biWidth = size.cx;
        info.bmiHeader.biHeight = -size.cy;
        info.bmiHeader.biPlanes = 1;
        info.bmiHeader.biBitCount = 32;
        void* pixels = nullptr;
        HBITMAP dib = CreateDIBSection(dc_, &info, DIB_RGB_COLORS, &pixels, nullptr, 0);
        if (!dib) return false;
        HGDIOBJ previous = SelectObject(dc_, dib);
        if (dib_) DeleteObject(dib_);
        else old_ = previous;
        dib_ = dib;
        pixels_ = pixels;
        size_ = size;
        base_.clear();
        return true;
    }

public:
    Frame() = default;
    Frame(const Frame&) = delete;
    ~Frame() {
        if (old_) SelectObject(dc_, old_);
        if (dib_) DeleteObject(dib_);
        if (dc_) DeleteDC(dc_);
    }

    Bitmap bitmap() const {
        return Bitmap(size_.cx, size_.cy, size_.cx*4, PixelFormat32bppPARGB, static_cast<BYTE*>(pixels_));
    }

    bool render(SIZE size, const SYSTEMTIME& t, bool seconds, bool hot) {
        if (!dc_ || size.cx < 1 || size.cy < 1) return false;
        if ((size.cx != size_.cx || size.cy != size_.cy) && !resize(size)) return false;
        auto target = bitmap();
        if (base_.empty() || isNight(t) != night_) {
            if (!background(target, isNight(t))) return false;
            night_ = isNight(t);
            base_.resize(size.cx * size.cy * 4);
            std::memcpy(base_.data(), pixels_, base_.size());
        } else {
            std::memcpy(pixels_, base_.data(), base_.size());
        }
        drawTime(target, t, seconds, hot);
        return true;
    }

    bool display(HWND window, POINT origin) {
        POINT src{};
        BLENDFUNCTION blend{AC_SRC_OVER, 0, 255, AC_SRC_ALPHA};
        return UpdateLayeredWindow(window, nullptr, &origin, &size_, dc_, &src, 0, &blend, ULW_ALPHA);
    }
};
} // namespace clock8
