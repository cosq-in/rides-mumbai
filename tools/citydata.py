# Packs the map grids for public/shared/city-data.js: each row is stored as its difference from the row above, as runs of equal values.
import base64, numpy as np
def pack(g, bits):  # g: 2D grid. bits: how many bits of the first byte hold the run length (5 for cls, 4 for cells)
    v = np.vstack([g[:1], g[1:] ^ g[:-1]]).ravel(); at = np.flatnonzero(np.r_[True, v[1:] != v[:-1], True]); o = bytearray()
    for s, e in zip(at[:-1], at[1:]):
        n = int(e - s); k = int(v[s]) << bits
        if n < 1 << bits: o.append(k | n); continue
        o.append(k)
        while n > 127: o.append(128 | n & 127); n >>= 7
        o.append(n)
    return base64.b64encode(bytes(o)).decode()
def unpack(t, shape, bits):
    b = base64.b64decode(t); o = np.zeros(shape[0] * shape[1], np.uint8); i = p = 0; top = (1 << bits) - 1
    while i < len(b):
        c = b[i]; i += 1; n = c & top
        if not n:
            k = 0
            while True:
                q = b[i]; i += 1; n |= (q & 127) << k; k += 7
                if q < 128: break
        o[p:p + n] = c >> bits; p += n
    return np.bitwise_xor.accumulate(o.reshape(shape), axis=0)
def save(im, path): im.save(path, 'WEBP', lossless=True, quality=100, method=6, exact=True)  # smaller than PNG, every pixel identical
