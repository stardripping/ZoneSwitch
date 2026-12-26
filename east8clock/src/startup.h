#pragma once

#include <windows.h>
#include <shlobj.h>
#include <wrl/client.h>
#include <string>

namespace clock8 {

// The shortcut itself is the setting. Do not reinstall it if the user removes it.
struct StartupLink {
    enum State { Off, On, Conflict, Unavailable };
    std::wstring path, target;

    static StartupLink current() {
        wchar_t directory[MAX_PATH]{}, program[MAX_PATH]{};
        DWORD length = GetModuleFileNameW(nullptr, program, MAX_PATH);
        if (!length || length >= MAX_PATH ||
            SHGetFolderPathW(nullptr, CSIDL_STARTUP, nullptr, SHGFP_TYPE_CURRENT, directory) != S_OK)
            return {};
        return {std::wstring(directory) + L"\\东八区时钟.lnk", program};
    }

    State state() const {
        if (path.empty() || target.empty()) return Unavailable;
        const DWORD attr = GetFileAttributesW(path.c_str());
        if (attr == INVALID_FILE_ATTRIBUTES)
            return GetLastError() == ERROR_FILE_NOT_FOUND ? Off : Unavailable;
        if (attr & (FILE_ATTRIBUTE_DIRECTORY | FILE_ATTRIBUTE_REPARSE_POINT)) return Conflict;
        Link link;
        if (!link.open()) return Unavailable;
        wchar_t program[MAX_PATH]{}, args[MAX_PATH]{};
        if (FAILED(link.file->Load(path.c_str(), STGM_READ)) ||
            link.shell->GetPath(program, MAX_PATH, nullptr, SLGP_RAWPATH) != S_OK ||
            FAILED(link.shell->GetArguments(args, MAX_PATH))) return Conflict;
        return !args[0] && !lstrcmpiW(program, target.c_str()) ? On : Conflict;
    }

    bool set(bool enabled) const {
        const auto before = state();
        // A same-name shortcut owned by another program must not be changed.
        if (before != Off && before != On) return false;
        if (enabled == (before == On)) return true;
        if (!enabled) return DeleteFileW(path.c_str()) != FALSE;

        Link link;
        const auto directory = target.substr(0, target.find_last_of(L'\\'));
        return link.open() && SUCCEEDED(link.shell->SetPath(target.c_str())) &&
               SUCCEEDED(link.shell->SetWorkingDirectory(directory.c_str())) &&
               SUCCEEDED(link.shell->SetDescription(L"东八区时钟 (UTC+8)")) &&
               SUCCEEDED(link.file->Save(path.c_str(), TRUE)) && state() == On;
    }

private:
    struct Link {
        Microsoft::WRL::ComPtr<IShellLinkW> shell;
        Microsoft::WRL::ComPtr<IPersistFile> file;
        bool open() {
            return SUCCEEDED(CoCreateInstance(CLSID_ShellLink, nullptr, CLSCTX_INPROC_SERVER,
                                              IID_PPV_ARGS(shell.GetAddressOf()))) &&
                   SUCCEEDED(shell.As(&file));
        }
    };
};
} // namespace clock8
