// Vertaling van kleine JavaScript-hulpfuncties naar C++ (voor WebAssembly).
// Bron: klem en naar in src/auto.js, hoekje in src/robotspeler.js.
// Nog niet gekoppeld aan de site; bouwen gaat met Emscripten (emcc).
#include <cmath>

extern "C" {

// const klem = (v, a, b) => Math.max(a, Math.min(b, v));
// Neem bij nul het juiste teken over, zoals Math.min en Math.max in JavaScript.
double klem(double v, double a, double b) {
    if (std::isnan(v) || std::isnan(a) || std::isnan(b)) return NAN;
    const double lo = v < b || (v == 0.0 && b == 0.0 && std::signbit(v)) ? v : b;
    return a > lo || (a == 0.0 && lo == 0.0 && !std::signbit(a)) ? a : lo;
}

// const naar = (dt, k) => 1 - Math.exp(-dt * k);
double naar(double dt, double k) { return 1.0 - std::exp(-dt * k); }

// const hoekje = (a) => Math.atan2(Math.sin(a), Math.cos(a));
double hoekje(double a) { return std::atan2(std::sin(a), std::cos(a)); }

}  // extern "C"
