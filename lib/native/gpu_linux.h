#pragma once
#include <webgpu/webgpu.h>

// Forgets the shared device when `ui` releases it.
void bloodyui_forget_gpu(WGPUDevice device);

// The view that an app wants to show, if `desc` is for the image that `ui` makes for it. Only once.
WGPUTextureView bloodyui_take_shown_view(WGPUDevice device, const WGPUBindGroupDescriptor *desc);
