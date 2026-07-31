import dns from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import net from "node:net";

const REQUEST_TIMEOUT_MS = 5000;
const blockedAddresses = new net.BlockList();

const blockedIpv4Subnets = [
    ["0.0.0.0", 8],
    ["10.0.0.0", 8],
    ["100.64.0.0", 10],
    ["127.0.0.0", 8],
    ["169.254.0.0", 16],
    ["172.16.0.0", 12],
    ["192.0.0.0", 24],
    ["192.0.2.0", 24],
    ["192.88.99.0", 24],
    ["192.168.0.0", 16],
    ["198.18.0.0", 15],
    ["198.51.100.0", 24],
    ["203.0.113.0", 24],
    ["224.0.0.0", 3],
];

for (const [address, prefix] of blockedIpv4Subnets) {
    blockedAddresses.addSubnet(address, prefix, "ipv4");
    blockedAddresses.addSubnet(
        `::ffff:${address}`,
        prefix + 96,
        "ipv6",
    );
}

for (const [address, prefix] of [
    ["::", 128],
    ["::1", 128],
    ["64:ff9b::", 96],
    ["64:ff9b:1::", 48],
    ["100::", 64],
    ["2001::", 23],
    ["2001:db8::", 32],
    ["2002::", 16],
    ["3fff::", 20],
    ["5f00::", 16],
    ["fc00::", 7],
    ["fe80::", 10],
    ["fec0::", 10],
    ["ff00::", 8],
]) {
    blockedAddresses.addSubnet(address, prefix, "ipv6");
}

function isPublicAddress(address) {
    const family = net.isIP(address);

    if (family === 4) {
        return !blockedAddresses.check(address, "ipv4");
    }
    if (family === 6) {
        return !blockedAddresses.check(address, "ipv6");
    }
    return false;
}

function defaultResolveAddresses(hostname) {
    const normalized = hostname.startsWith("[")
        ? hostname.slice(1, -1)
        : hostname;

    const family = net.isIP(normalized);
    if (family !== 0) {
        return {
            promise: Promise.resolve([{ address: normalized, family }]),
            cancel() {},
        };
    }

    const resolver = new dns.Resolver();
    const promise = Promise.allSettled([
        resolver.resolve4(normalized),
        resolver.resolve6(normalized),
    ]).then((results) => results.flatMap((result, index) => {
        if (result.status === "rejected") {
            return [];
        }

        const addressFamily = index === 0 ? 4 : 6;
        return result.value.map((address) => ({
            address,
            family: addressFamily,
        }));
    }));

    return {
        promise,
        cancel() {
            resolver.cancel();
        },
    };
}

function defaultRequestStatus(url, target, timeoutMs) {
    const transport = url.protocol === "https:" ? https : http;

    return new Promise((resolve) => {
        let settled = false;
        let timeout;
        const finish = (status) => {
            if (!settled) {
                settled = true;
                clearTimeout(timeout);
                resolve(status);
            }
        };
        const request = transport.get(url, {
            lookup(_hostname, options, callback) {
                if (options?.all) {
                    callback(null, [target]);
                    return;
                }

                callback(null, target.address, target.family);
            },
        }, (response) => {
            const { statusCode } = response;

            response.destroy();
            finish(statusCode ?? null);
        });

        timeout = setTimeout(() => {
            request.destroy();
            finish(null);
        }, timeoutMs);
        request.on("error", () => finish(null));
    });
}

export async function isUrlReachable(originalUrl, dependencies = {}) {
    const resolveAddresses = dependencies.resolveAddresses
        ?? defaultResolveAddresses;
    const requestStatus = dependencies.requestStatus
        ?? defaultRequestStatus;
    const timeoutMs = dependencies.timeoutMs ?? REQUEST_TIMEOUT_MS;
    const startedAt = Date.now();
    let expired = false;
    let timeout;
    let cancelResolution = () => {};

    try {
        const validation = (async () => {
            const url = new URL(originalUrl);
            const resolution = resolveAddresses(url.hostname);
            const addressesPromise = resolution?.promise ?? resolution;
            cancelResolution = resolution?.cancel?.bind(resolution) ?? (() => {});
            const addresses = await addressesPromise;

            if (
                expired
                || addresses.length === 0
                || addresses.some(({ address }) => !isPublicAddress(address))
            ) {
                return false;
            }

            const remainingMs = Math.max(
                1,
                timeoutMs - (Date.now() - startedAt),
            );
            const status = await requestStatus(
                url,
                addresses[0],
                remainingMs,
            );
            return !expired
                && Number.isInteger(status)
                && status >= 200
                && status <= 399;
        })();
        const deadline = new Promise((resolve) => {
            timeout = setTimeout(() => {
                expired = true;
                cancelResolution();
                resolve(false);
            }, timeoutMs);
        });

        return await Promise.race([validation, deadline]);
    } catch {
        return false;
    } finally {
        clearTimeout(timeout);
    }
}
