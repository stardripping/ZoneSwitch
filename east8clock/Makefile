CXX := g++
CXXFLAGS := -std=c++17 -DUNICODE -D_UNICODE -DNOMINMAX -D_WIN32_WINNT=0x0A00 \
            -finput-charset=UTF-8 -Wall -Wextra -Os -static -s
LDLIBS := -lgdiplus -lgdi32 -lshell32 -lshlwapi -lshcore -luser32 -lole32 -luuid
COMMON := src/clock.h src/face.h src/startup.h build/clock.res
TARGET ?= East8Clock.exe

.PHONY: all check
all: $(TARGET)

$(TARGET): src/main.cpp $(COMMON)
	$(CXX) $(CXXFLAGS) -mwindows -municode $< build/clock.res $(LDLIBS) -o $@

build/clock.res: src/clock.rc src/clock.manifest src/clock.ico src/day.png src/night.png
	@if not exist build mkdir build
	windres -I src -i $< -O coff -o $@

build/check.exe: tests/check.cpp $(COMMON)
	$(CXX) $(CXXFLAGS) $< build/clock.res $(LDLIBS) -o $@

check: build/check.exe
	build\check.exe
