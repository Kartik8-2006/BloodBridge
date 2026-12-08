let getToken = null;
export const setTokenGetter = (fn) => {
    getToken = fn;
};
const BASE = process.env.NEXT_PUBLIC_API_URL ?? '';
export class ApiError extends Error {
    status;
    code;
    fields;
    constructor(status, code, message, fields) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.code = code;
        this.fields = fields;
    }
}
async function request(method, path, body) {
    const headers = {};
    const isForm = body instanceof FormData;
    if (body !== undefined && !isForm)
        headers['Content-Type'] = 'application/json';
    const token = getToken ? await getToken() : null;
    if (token)
        headers.Authorization = `Bearer ${token}`;
    let res;
    try {
        res = await fetch(`${BASE}/api${path}`, {
            method,
            headers,
            body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
        });
    }
    catch {
        throw new ApiError(0, 'network', 'Cannot reach the server. Check your connection and try again.');
    }
    const data = (await res.json().catch(() => ({})));
    if (!res.ok) {
        const details = data.error?.details;
        const fields = details && typeof details === 'object' && !Array.isArray(details) ? details : undefined;
        throw new ApiError(res.status, data.error?.code ?? 'error', data.error?.message ?? 'Something went wrong. Please try again.', fields);
    }
    return data;
}
/** Downloads a file the API protects with the session token (a plain link cannot send it). */
export async function download(path, fallbackName) {
    const token = getToken ? await getToken() : null;
    let res;
    try {
        res = await fetch(`${BASE}/api${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    }
    catch {
        throw new ApiError(0, 'network', 'Cannot reach the server. Check your connection and try again.');
    }
    if (!res.ok)
        throw new ApiError(res.status, 'error', 'Could not download the file.');
    const name = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? fallbackName;
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
export const api = {
    get: (path) => request('GET', path),
    post: (path, body) => request('POST', path, body ?? {}),
    put: (path, body) => request('PUT', path, body),
    patch: (path, body) => request('PATCH', path, body),
    delete: (path) => request('DELETE', path),
};
export function qs(params) {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== null && v !== '')
            sp.set(k, String(v));
    }
    const s = sp.toString();
    return s ? `?${s}` : '';
}
