import { assertBrowserSkCeremonyAllowed } from "./opfs-sk/browser-gate.js";
import {
	asBytes,
	readBytes,
	toHex,
	wasmExport,
	wasmExportWithArgs,
	withStack,
	writeBytes,
	zeroizeBytes,
} from "./signature-common.js";
import type { BytesLike, IFnDsa, MlDsaVariant } from "./types.js";
import type { MlDsa65Wasm } from "./vendor/mldsa65.js";
import MlDsa65Module from "./vendor/mldsa65.js";
import type { MlDsa87Wasm } from "./vendor/mldsa87.js";
import MlDsa87Module from "./vendor/mldsa87.js";

type MlDsaModule = MlDsa65Wasm & MlDsa87Wasm;

type MlDsaApi = {
	getModule: () => Promise<MlDsaModule>;
	publicKeyBytes: (module: MlDsaModule) => number;
	privateKeyBytes: (module: MlDsaModule) => number;
	signatureBytes: (module: MlDsaModule) => number;
	seedBytes: (module: MlDsaModule) => number;
	randomBytes: (module: MlDsaModule) => number;
	keypair: (
		module: MlDsaModule,
		pk: number,
		sk: number,
		seed: number,
	) => number;
	sign: (
		module: MlDsaModule,
		sig: number,
		msg: number,
		msgLen: number,
		sk: number,
		rnd: number,
	) => number;
	verify: (
		module: MlDsaModule,
		sig: number,
		sigLen: number,
		msg: number,
		msgLen: number,
		pk: number,
	) => number;
};

let mldsa65Promise: Promise<MlDsaModule> | null = null;
let mldsa87Promise: Promise<MlDsaModule> | null = null;

function getMlDsa65Module() {
	if (!mldsa65Promise) {
		mldsa65Promise = MlDsa65Module() as Promise<MlDsaModule>;
	}
	return mldsa65Promise;
}

function getMlDsa87Module() {
	if (!mldsa87Promise) {
		mldsa87Promise = MlDsa87Module() as Promise<MlDsaModule>;
	}
	return mldsa87Promise;
}

function getApi(variant: MlDsaVariant): MlDsaApi {
	if (variant === "dilithium5") {
		return {
			getModule: getMlDsa87Module,
			publicKeyBytes: (module) => wasmExport(module._mldsa87_public_key_bytes),
			privateKeyBytes: (module) =>
				wasmExport(module._mldsa87_private_key_bytes),
			signatureBytes: (module) => wasmExport(module._mldsa87_signature_bytes),
			seedBytes: (module) => wasmExport(module._mldsa87_seed_bytes),
			randomBytes: (module) => wasmExport(module._mldsa87_random_bytes),
			keypair: (module, pk, sk, seed) =>
				wasmExportWithArgs(module._mldsa87_keypair_seeded, pk, sk, seed),
			sign: (module, sig, msg, msgLen, sk, rnd) =>
				wasmExportWithArgs(
					module._mldsa87_sign_seeded,
					sig,
					msg,
					msgLen,
					sk,
					rnd,
				),
			verify: (module, sig, sigLen, msg, msgLen, pk) =>
				wasmExportWithArgs(
					module._mldsa87_verify_signature,
					sig,
					sigLen,
					msg,
					msgLen,
					pk,
				),
		};
	}

	return {
		getModule: getMlDsa65Module,
		publicKeyBytes: (module) => wasmExport(module._mldsa65_public_key_bytes),
		privateKeyBytes: (module) => wasmExport(module._mldsa65_private_key_bytes),
		signatureBytes: (module) => wasmExport(module._mldsa65_signature_bytes),
		seedBytes: (module) => wasmExport(module._mldsa65_seed_bytes),
		randomBytes: (module) => wasmExport(module._mldsa65_random_bytes),
		keypair: (module, pk, sk, seed) =>
			wasmExportWithArgs(module._mldsa65_keypair_seeded, pk, sk, seed),
		sign: (module, sig, msg, msgLen, sk, rnd) =>
			wasmExportWithArgs(
				module._mldsa65_sign_seeded,
				sig,
				msg,
				msgLen,
				sk,
				rnd,
			),
		verify: (module, sig, sigLen, msg, msgLen, pk) =>
			wasmExportWithArgs(
				module._mldsa65_verify_signature,
				sig,
				sigLen,
				msg,
				msgLen,
				pk,
			),
	};
}

async function ensureInit(variant: MlDsaVariant): Promise<MlDsaModule> {
	return getApi(variant).getModule();
}

class MlDsaWrapper implements IFnDsa {
	constructor(private readonly variant: MlDsaVariant) {}

	keypair() {
		assertBrowserSkCeremonyAllowed();
		const pairPromise = (async () => {
			const api = getApi(this.variant);
			const module = await api.getModule();
			const seed = crypto.getRandomValues(
				new Uint8Array(api.seedBytes(module)),
			);
			try {
				return withStack(module, (alloc) => {
					const pkPtr = alloc(api.publicKeyBytes(module));
					const skPtr = alloc(api.privateKeyBytes(module));
					const seedPtr = writeBytes(module, alloc, seed);
					const rc = api.keypair(module, pkPtr, skPtr, seedPtr);
					if (rc !== 0) {
						throw new Error(`ML-DSA keypair failed with code ${rc}`);
					}
					return {
						public_key: readBytes(module, pkPtr, api.publicKeyBytes(module)),
						private_key: readBytes(module, skPtr, api.privateKeyBytes(module)),
					};
				});
			} finally {
				zeroizeBytes(seed);
			}
		})();

		return {
			get: (key: "public_key" | "private_key") =>
				pairPromise.then((pair) =>
					key === "public_key" ? pair.public_key : pair.private_key,
				),
		};
	}

	sign(message: BytesLike, private_key: BytesLike): Promise<Uint8Array> {
		assertBrowserSkCeremonyAllowed();
		return Promise.all([
			ensureInit(this.variant),
			Promise.resolve(private_key),
		]).then(([module, sk]) => {
			const api = getApi(this.variant);
			// Raw caller message; WASM applies FIPS 204 pure empty-context M'.
			const msg = asBytes(message);
			const key = asBytes(sk);
			const rnd = crypto.getRandomValues(
				new Uint8Array(api.randomBytes(module)),
			);
			try {
				return withStack(module, (alloc) => {
					const sigPtr = alloc(api.signatureBytes(module));
					const msgPtr = writeBytes(module, alloc, msg);
					const skPtr = writeBytes(module, alloc, key);
					const rndPtr = writeBytes(module, alloc, rnd);
					const rc = api.sign(
						module,
						sigPtr,
						msgPtr,
						msg.length,
						skPtr,
						rndPtr,
					);
					if (rc !== 0) {
						throw new Error(`ML-DSA sign failed with code ${rc}`);
					}
					return readBytes(module, sigPtr, api.signatureBytes(module));
				});
			} finally {
				zeroizeBytes(rnd);
			}
		});
	}

	verify(
		signature: BytesLike,
		message: BytesLike,
		public_key: BytesLike,
	): Promise<boolean> {
		return Promise.all([
			ensureInit(this.variant),
			Promise.resolve(public_key),
		]).then(([module, pk]) => {
			const api = getApi(this.variant);
			const sig = asBytes(signature);
			// Raw caller message; WASM applies FIPS 204 pure empty-context M'.
			const msg = asBytes(message);
			const key = asBytes(pk);
			return withStack(module, (alloc) => {
				const sigPtr = writeBytes(module, alloc, sig);
				const msgPtr = writeBytes(module, alloc, msg);
				const pkPtr = writeBytes(module, alloc, key);
				return (
					api.verify(module, sigPtr, sig.length, msgPtr, msg.length, pkPtr) ===
					0
				);
			});
		});
	}

	buffer_to_string(value: BytesLike): string {
		if (typeof value === "string") return value;
		return toHex(asBytes(value));
	}
}

export async function loadMlDsa3(): Promise<IFnDsa> {
	await ensureInit("dilithium3");
	return new MlDsaWrapper("dilithium3");
}

export async function loadMlDsa5(): Promise<IFnDsa> {
	await ensureInit("dilithium5");
	return new MlDsaWrapper("dilithium5");
}
