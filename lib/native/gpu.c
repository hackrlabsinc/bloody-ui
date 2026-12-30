// Shares the device that `ui` draws windows with, so that an app can draw pictures on it.
//
// On Linux `ui` calls wgpu-native, and this file defines two of its functions. Once an app asked for
// it, they prefer a strong adapter and raise the limits of the device to what the adapter has. The
// other systems don't share anything yet.
#define _GNU_SOURCE
#include <stdint.h>
#include <string.h>

typedef struct bloodyui_gpu {
    uint64_t device;
    uint32_t kind; // 1 discrete, 2 integrated, 3 the CPU, 4 unknown
    uint32_t name_length;
    uint8_t name[128];
} bloodyui_gpu;

#if defined(__linux__) && defined(__has_include)
#if __has_include(<webgpu/webgpu.h>)
#define HAS_WGPU 1
#endif
#endif

#ifdef HAS_WGPU
#include "gpu_linux.h"
#include <dlfcn.h>
#include <stdbool.h>
#include <stdlib.h>

#define REAL(name) \
    static __typeof__(&name) real; \
    if (!real) real = (__typeof__(&name))dlsym(RTLD_NEXT, #name); \
    if (!real) abort()

// `ui` makes devices and draws on one thread.
static _Thread_local bool is_wanted;
static _Thread_local bloodyui_gpu shared;
static _Thread_local WGPUTextureView shown_view;

void bloodyui_gpu_share(void) { is_wanted = true; }

// Returns 0 when there is no device to share.
uint32_t bloodyui_gpu_get(bloodyui_gpu *out) {
    *out = shared;
    return shared.device != 0;
}

void bloodyui_gpu_show(uint64_t view) { shown_view = (WGPUTextureView)(uintptr_t)view; }

// Returns 1 if the view went in the image that `ui` made since `bloodyui_gpu_show`.
uint32_t bloodyui_gpu_has_shown(void) {
    bool has_shown = !shown_view;
    shown_view = NULL;
    return has_shown;
}

void bloodyui_forget_gpu(WGPUDevice device) {
    if ((uint64_t)(uintptr_t)device == shared.device) shared = (bloodyui_gpu){0};
}

WGPUTextureView bloodyui_take_shown_view(WGPUDevice device, const WGPUBindGroupDescriptor *desc) {
    if (!shown_view || (uint64_t)(uintptr_t)device != shared.device || desc->entryCount != 2) return NULL;
    if (!desc->entries[0].textureView || !desc->entries[1].sampler) return NULL;
    WGPUTextureView view = shown_view;
    shown_view = NULL;
    return view;
}

WGPUFuture wgpuInstanceRequestAdapter(WGPUInstance instance, const WGPURequestAdapterOptions *options, WGPURequestAdapterCallbackInfo callback) {
    REAL(wgpuInstanceRequestAdapter);
    if (!is_wanted || !options || options->powerPreference != WGPUPowerPreference_Undefined) return real(instance, options, callback);
    WGPURequestAdapterOptions strong = *options;
    strong.powerPreference = WGPUPowerPreference_HighPerformance;
    return real(instance, &strong, callback);
}

typedef struct Request {
    WGPURequestDeviceStatus status;
    WGPUDevice device;
    bool is_done;
} Request;

static void on_device(WGPURequestDeviceStatus status, WGPUDevice device, WGPUStringView message, void *request, void *unused) {
    (void)message; (void)unused;
    *(Request *)request = (Request){status, device, true};
}

static uint32_t kind_of(WGPUAdapterType type) {
    switch (type) {
        case WGPUAdapterType_DiscreteGPU: return 1;
        case WGPUAdapterType_IntegratedGPU: return 2;
        case WGPUAdapterType_CPU: return 3;
        default: return 4;
    }
}

static void remember(WGPUAdapter adapter, WGPUDevice device) {
    WGPUAdapterInfo info = WGPU_ADAPTER_INFO_INIT;
    if (wgpuAdapterGetInfo(adapter, &info) != WGPUStatus_Success) return;
    shared = (bloodyui_gpu){.device = (uint64_t)(uintptr_t)device, .kind = kind_of(info.adapterType)};
    size_t length = info.device.length < sizeof shared.name ? info.device.length : sizeof shared.name;
    if (info.device.data) {
        memcpy(shared.name, info.device.data, length);
        shared.name_length = (uint32_t)length;
    }
    wgpuAdapterInfoFreeMembers(info);
}

WGPUFuture wgpuAdapterRequestDevice(WGPUAdapter adapter, const WGPUDeviceDescriptor *desc, WGPURequestDeviceCallbackInfo callback) {
    REAL(wgpuAdapterRequestDevice);
    WGPULimits most = WGPU_LIMITS_INIT;
    if (!is_wanted || !desc || !desc->requiredLimits || wgpuAdapterGetLimits(adapter, &most) != WGPUStatus_Success) return real(adapter, desc, callback);
    WGPULimits limits = *desc->requiredLimits;
    limits.maxBufferSize = most.maxBufferSize;
    limits.maxStorageBufferBindingSize = most.maxStorageBufferBindingSize;
    WGPUDeviceDescriptor larger = *desc;
    larger.requiredLimits = &limits;
    // wgpu-native answers before it returns. Should it ever answer later, this is still there.
    static _Thread_local Request request;
    request = (Request){0};
    WGPURequestDeviceCallbackInfo own = WGPU_REQUEST_DEVICE_CALLBACK_INFO_INIT;
    own.mode = WGPUCallbackMode_AllowSpontaneous;
    own.callback = on_device;
    own.userdata1 = &request;
    WGPUFuture future = real(adapter, &larger, own);
    // The window matters more than sharing.
    if (!request.is_done || request.status != WGPURequestDeviceStatus_Success || !request.device) return real(adapter, desc, callback);
    remember(adapter, request.device);
    callback.callback(request.status, request.device, (WGPUStringView){.data = "", .length = 0}, callback.userdata1, callback.userdata2);
    return future;
}
#else
void bloodyui_gpu_share(void) {}
uint32_t bloodyui_gpu_get(bloodyui_gpu *out) {
    memset(out, 0, sizeof *out);
    return 0;
}
void bloodyui_gpu_show(uint64_t view) { (void)view; }
uint32_t bloodyui_gpu_has_shown(void) { return 0; }
#endif
