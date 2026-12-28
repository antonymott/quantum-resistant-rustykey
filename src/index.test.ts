import { ml_dsa65, ml_dsa87 } from "@noble/post-quantum/ml-dsa.js";
import { describe, expect, it } from "vitest";
import {
	loadFnDsa512,
	loadFnDsa1024,
	loadMlDsa3,
	loadMlDsa5,
	loadMlKem512,
	loadMlKem768,
	loadMlKem1024,
	loadSlhDsa128,
	loadSlhDsa192,
	loadSlhDsa256,
	loadSqisignLvl1,
	loadSqisignLvl3,
	loadSqisignLvl5,
	MLDSA65_KAT_MSG_HEX,
	MLDSA65_KAT_PK_HEX,
	MLDSA65_KAT_SIG_HEX,
	MLDSA87_KAT_MSG_HEX,
	MLDSA87_KAT_PK_HEX,
	MLDSA87_KAT_SIG_HEX,
	SLHDSA128S_KAT_MSG_HEX,
	SLHDSA128S_KAT_PK_HEX,
	SLHDSA128S_KAT_SIG_HEX,
	SLHDSA192S_KAT_MSG_HEX,
	SLHDSA192S_KAT_PK_HEX,
	SLHDSA192S_KAT_SIG_HEX,
	SLHDSA256S_KAT_MSG_HEX,
	SLHDSA256S_KAT_PK_HEX,
	SLHDSA256S_KAT_SIG_HEX,
	SQISIGN_LVL1_KAT0_MSG_HEX,
	SQISIGN_LVL1_KAT0_PK_HEX,
	SQISIGN_LVL1_KAT0_SIG_HEX,
	SQISIGN_LVL3_KAT0_MSG_HEX,
	SQISIGN_LVL3_KAT0_PK_HEX,
	SQISIGN_LVL3_KAT0_SIG_HEX,
	SQISIGN_LVL5_KAT0_MSG_HEX,
	SQISIGN_LVL5_KAT0_PK_HEX,
	SQISIGN_LVL5_KAT0_SIG_HEX,
} from "./index";
import { fromHex } from "./signature-common";

describe("quantum-resistant-rustykey (mlkem-wasm adapter)", () => {
	it("round-trips encrypt/decrypt + AES-GCM message", async () => {
		const mlkem = await loadMlKem768();

		const kp = mlkem.keypair();
		const publicKey = await kp.get("public_key");
		const privateKey = await kp.get("private_key");

		const enc = mlkem.encrypt(publicKey);
		const ciphertext = await enc.get("cyphertext");
		const sharedSecretEnc = await enc.get("secret");

		const sharedSecretDec = await mlkem.decrypt(ciphertext, privateKey);

		expect(new Uint8Array(sharedSecretDec)).toEqual(
			new Uint8Array(sharedSecretEnc),
		);

		const msg = "hello from mlkem-wasm";
		const encryptedMessage = await mlkem.encryptMessage(msg, sharedSecretDec);
		const decryptedMessage = await mlkem.decryptMessage(
			encryptedMessage,
			sharedSecretDec,
		);

		expect(decryptedMessage).toBe(msg);
	});

	it("round-trips ML-KEM-512 encrypt/decrypt + AES-GCM message", async () => {
		const mlkem = await loadMlKem512();

		const kp = mlkem.keypair();
		const publicKey = await kp.get("public_key");
		const privateKey = await kp.get("private_key");

		const enc = mlkem.encrypt(publicKey);
		const ciphertext = await enc.get("cyphertext");
		const sharedSecretEnc = await enc.get("secret");
		const sharedSecretDec = await mlkem.decrypt(ciphertext, privateKey);

		expect(new Uint8Array(sharedSecretDec as ArrayBuffer)).toEqual(
			new Uint8Array(sharedSecretEnc as ArrayBuffer),
		);

		const msg = "hello from mlkem-512";
		const encryptedMessage = await mlkem.encryptMessage(msg, sharedSecretDec);
		const decryptedMessage = await mlkem.decryptMessage(
			encryptedMessage,
			sharedSecretDec,
		);
		expect(decryptedMessage).toBe(msg);
	});

	it("round-trips ML-KEM-768 keys through JWK base64url", async () => {
		const mlkem = await import("./vendor/mlkem.js");
		const impl = mlkem.default;
		const pair = await impl.generateKey("ML-KEM-768", true, [
			"encapsulateBits",
			"decapsulateBits",
		]);
		const jwk = (await impl.exportKey("jwk", pair.privateKey)) as JsonWebKey & {
			pub?: string;
			priv?: string;
		};
		expect(jwk.kty).toBe("AKP");
		expect(jwk.pub).toMatch(/^[A-Za-z0-9_-]+$/);
		expect(jwk.priv).toMatch(/^[A-Za-z0-9_-]+$/);

		const imported = await impl.importKey("jwk", jwk, "ML-KEM-768", true, [
			"decapsulateBits",
		]);
		const reexport = (await impl.exportKey("jwk", imported)) as JsonWebKey & {
			pub?: string;
			priv?: string;
		};
		expect(reexport.pub).toBe(jwk.pub);
		expect(reexport.priv).toBe(jwk.priv);
	});

	it("round-trips ML-KEM-1024 encrypt/decrypt + AES-GCM message", async () => {
		const mlkem = await loadMlKem1024();

		const kp = mlkem.keypair();
		const publicKey = await kp.get("public_key");
		const privateKey = await kp.get("private_key");

		const enc = mlkem.encrypt(publicKey);
		const ciphertext = await enc.get("cyphertext");
		const sharedSecretEnc = await enc.get("secret");
		const sharedSecretDec = await mlkem.decrypt(ciphertext, privateKey);

		expect(new Uint8Array(sharedSecretDec as ArrayBuffer)).toEqual(
			new Uint8Array(sharedSecretEnc as ArrayBuffer),
		);

		const msg = "hello from mlkem-1024";
		const encryptedMessage = await mlkem.encryptMessage(msg, sharedSecretDec);
		const decryptedMessage = await mlkem.decryptMessage(
			encryptedMessage,
			sharedSecretDec,
		);
		expect(decryptedMessage).toBe(msg);
	});

	it("signs and verifies with FN-DSA Falcon-512", async () => {
		const fndsa = await loadFnDsa512();
		const kp = fndsa.keypair();
		const publicKey = (await kp.get("public_key")) as Uint8Array;
		const privateKey = (await kp.get("private_key")) as Uint8Array;

		const message = new TextEncoder().encode("hello falcon-512");
		const signature = await fndsa.sign(message, privateKey);
		const ok = await fndsa.verify(signature, message, publicKey);

		expect(ok).toBe(true);
	});

	it("signs and verifies with FN-DSA Falcon-1024", async () => {
		const fndsa = await loadFnDsa1024();
		const kp = fndsa.keypair();
		const publicKey = (await kp.get("public_key")) as Uint8Array;
		const privateKey = (await kp.get("private_key")) as Uint8Array;

		const message = new TextEncoder().encode("hello falcon-1024");
		const signature = await fndsa.sign(message, privateKey);
		const ok = await fndsa.verify(signature, message, publicKey);

		expect(ok).toBe(true);
	});

	it("signs and verifies with ML-DSA Dilithium3", async () => {
		const mldsa = await loadMlDsa3();
		const kp = mldsa.keypair();
		const publicKey = (await kp.get("public_key")) as Uint8Array;
		const privateKey = (await kp.get("private_key")) as Uint8Array;

		const message = new TextEncoder().encode("hello dilithium3");
		const signature = await mldsa.sign(message, privateKey);
		const ok = await mldsa.verify(signature, message, publicKey);

		expect(ok).toBe(true);
	});

	it("signs and verifies with ML-DSA Dilithium5", async () => {
		const mldsa = await loadMlDsa5();
		const kp = mldsa.keypair();
		const publicKey = (await kp.get("public_key")) as Uint8Array;
		const privateKey = (await kp.get("private_key")) as Uint8Array;

		const message = new TextEncoder().encode("hello dilithium5");
		const signature = await mldsa.sign(message, privateKey);
		const ok = await mldsa.verify(signature, message, publicKey);

		expect(ok).toBe(true);
	});

	it("signs and verifies with SLH-DSA SHA2-128s", async () => {
		const slhdsa = await loadSlhDsa128();
		const kp = slhdsa.keypair();
		const publicKey = (await kp.get("public_key")) as Uint8Array;
		const privateKey = (await kp.get("private_key")) as Uint8Array;

		const message = new TextEncoder().encode("hello slh-dsa-128s");
		const signature = await slhdsa.sign(message, privateKey);
		const ok = await slhdsa.verify(signature, message, publicKey);

		expect(ok).toBe(true);
	}, 30_000);

	it("signs and verifies with SLH-DSA SHA2-192s", async () => {
		const slhdsa = await loadSlhDsa192();
		const kp = slhdsa.keypair();
		const publicKey = (await kp.get("public_key")) as Uint8Array;
		const privateKey = (await kp.get("private_key")) as Uint8Array;

		const message = new TextEncoder().encode("hello slh-dsa-192s");
		const signature = await slhdsa.sign(message, privateKey);
		const ok = await slhdsa.verify(signature, message, publicKey);

		expect(ok).toBe(true);
	}, 60_000);

	it("signs and verifies with SLH-DSA SHA2-256s", async () => {
		const slhdsa = await loadSlhDsa256();
		const kp = slhdsa.keypair();
		const publicKey = (await kp.get("public_key")) as Uint8Array;
		const privateKey = (await kp.get("private_key")) as Uint8Array;

		const message = new TextEncoder().encode("hello slh-dsa-256s");
		const signature = await slhdsa.sign(message, privateKey);
		const ok = await slhdsa.verify(signature, message, publicKey);

		expect(ok).toBe(true);
	}, 120_000);

	it("verifies SQISign level-1 against an upstream NIST KAT vector", async () => {
		const sq = await loadSqisignLvl1();
		const pk = fromHex(SQISIGN_LVL1_KAT0_PK_HEX);
		const msg = fromHex(SQISIGN_LVL1_KAT0_MSG_HEX);
		const sig = fromHex(SQISIGN_LVL1_KAT0_SIG_HEX);
		expect(await sq.verify(sig, msg, pk)).toBe(true);

		const bad = new Uint8Array(sig);
		bad[0] ^= 1;
		expect(await sq.verify(bad, msg, pk)).toBe(false);
	}, 60_000);

	it("verifies SQISign level-3 against an upstream NIST KAT vector", async () => {
		const sq = await loadSqisignLvl3();
		const pk = fromHex(SQISIGN_LVL3_KAT0_PK_HEX);
		const msg = fromHex(SQISIGN_LVL3_KAT0_MSG_HEX);
		const sig = fromHex(SQISIGN_LVL3_KAT0_SIG_HEX);
		expect(await sq.verify(sig, msg, pk)).toBe(true);

		const bad = new Uint8Array(sig);
		bad[0] ^= 1;
		expect(await sq.verify(bad, msg, pk)).toBe(false);
	}, 60_000);

	it("verifies SQISign level-5 against an upstream NIST KAT vector", async () => {
		const sq = await loadSqisignLvl5();
		const pk = fromHex(SQISIGN_LVL5_KAT0_PK_HEX);
		const msg = fromHex(SQISIGN_LVL5_KAT0_MSG_HEX);
		const sig = fromHex(SQISIGN_LVL5_KAT0_SIG_HEX);
		expect(await sq.verify(sig, msg, pk)).toBe(true);

		const bad = new Uint8Array(sig);
		bad[0] ^= 1;
		expect(await sq.verify(bad, msg, pk)).toBe(false);
	}, 120_000);

	it("signs and verifies with SQISign level-1 (round-trip)", async () => {
		const sq = await loadSqisignLvl1();
		const kp = sq.keypair();
		const pk = (await kp.get("public_key")) as Uint8Array;
		const sk = (await kp.get("private_key")) as Uint8Array;
		const message = new TextEncoder().encode("sqisign-l1-round-trip");
		const skBefore = new Uint8Array(sk);
		const signature = await sq.sign(message, sk);
		expect(sk).toEqual(skBefore);
		expect(await sq.verify(signature, message, pk)).toBe(true);
	}, 120_000);

	it("verifies ML-DSA-65 against a NIST FIPS 204 pure empty-context KAT vector", async () => {
		const mldsa = await loadMlDsa3();
		const pk = fromHex(MLDSA65_KAT_PK_HEX);
		const msg = fromHex(MLDSA65_KAT_MSG_HEX);
		const sig = fromHex(MLDSA65_KAT_SIG_HEX);
		expect(await mldsa.verify(sig, msg, pk)).toBe(true);
		expect(ml_dsa65.verify(sig, msg, pk)).toBe(true);

		const bad = new Uint8Array(sig);
		bad[0] ^= 1;
		expect(await mldsa.verify(bad, msg, pk)).toBe(false);
	});

	it("verifies ML-DSA-87 against a NIST FIPS 204 pure empty-context KAT vector", async () => {
		const mldsa = await loadMlDsa5();
		const pk = fromHex(MLDSA87_KAT_PK_HEX);
		const msg = fromHex(MLDSA87_KAT_MSG_HEX);
		const sig = fromHex(MLDSA87_KAT_SIG_HEX);
		expect(await mldsa.verify(sig, msg, pk)).toBe(true);
		expect(ml_dsa87.verify(sig, msg, pk)).toBe(true);

		const bad = new Uint8Array(sig);
		bad[0] ^= 1;
		expect(await mldsa.verify(bad, msg, pk)).toBe(false);
	});

	it("interoperates ML-DSA-65 empty-context signatures with @noble/post-quantum", async () => {
		const mldsa = await loadMlDsa3();
		const kp = mldsa.keypair();
		const publicKey = (await kp.get("public_key")) as Uint8Array;
		const privateKey = (await kp.get("private_key")) as Uint8Array;
		const message = new TextEncoder().encode("mldsa65-empty-context");

		const signature = await mldsa.sign(message, privateKey);
		expect(ml_dsa65.verify(signature, message, publicKey)).toBe(true);

		const nobleKeys = ml_dsa65.keygen();
		const nobleSig = ml_dsa65.sign(message, nobleKeys.secretKey);
		expect(await mldsa.verify(nobleSig, message, nobleKeys.publicKey)).toBe(
			true,
		);

		const unprefixed = ml_dsa65.internal.sign(message, nobleKeys.secretKey);
		expect(await mldsa.verify(unprefixed, message, nobleKeys.publicKey)).toBe(
			false,
		);
	});

	it("interoperates ML-DSA-87 empty-context signatures with @noble/post-quantum", async () => {
		const mldsa = await loadMlDsa5();
		const kp = mldsa.keypair();
		const publicKey = (await kp.get("public_key")) as Uint8Array;
		const privateKey = (await kp.get("private_key")) as Uint8Array;
		const message = new TextEncoder().encode("mldsa87-empty-context");

		const signature = await mldsa.sign(message, privateKey);
		expect(ml_dsa87.verify(signature, message, publicKey)).toBe(true);

		const nobleKeys = ml_dsa87.keygen();
		const nobleSig = ml_dsa87.sign(message, nobleKeys.secretKey);
		expect(await mldsa.verify(nobleSig, message, nobleKeys.publicKey)).toBe(
			true,
		);

		const unprefixed = ml_dsa87.internal.sign(message, nobleKeys.secretKey);
		expect(await mldsa.verify(unprefixed, message, nobleKeys.publicKey)).toBe(
			false,
		);
	});

	it("verifies SLH-DSA-SHA2-128s against a NIST FIPS 205 KAT vector", async () => {
		const slhdsa = await loadSlhDsa128();
		const pk = fromHex(SLHDSA128S_KAT_PK_HEX);
		const msg = fromHex(SLHDSA128S_KAT_MSG_HEX);
		const sig = fromHex(SLHDSA128S_KAT_SIG_HEX);
		expect(await slhdsa.verify(sig, msg, pk)).toBe(true);

		const bad = new Uint8Array(sig);
		bad[0] ^= 1;
		expect(await slhdsa.verify(bad, msg, pk)).toBe(false);
	}, 30_000);

	it("verifies SLH-DSA-SHA2-192s against a NIST FIPS 205 KAT vector", async () => {
		const slhdsa = await loadSlhDsa192();
		const pk = fromHex(SLHDSA192S_KAT_PK_HEX);
		const msg = fromHex(SLHDSA192S_KAT_MSG_HEX);
		const sig = fromHex(SLHDSA192S_KAT_SIG_HEX);
		expect(await slhdsa.verify(sig, msg, pk)).toBe(true);

		const bad = new Uint8Array(sig);
		bad[0] ^= 1;
		expect(await slhdsa.verify(bad, msg, pk)).toBe(false);
	}, 60_000);

	it("verifies SLH-DSA-SHA2-256s against a NIST FIPS 205 KAT vector", async () => {
		const slhdsa = await loadSlhDsa256();
		const pk = fromHex(SLHDSA256S_KAT_PK_HEX);
		const msg = fromHex(SLHDSA256S_KAT_MSG_HEX);
		const sig = fromHex(SLHDSA256S_KAT_SIG_HEX);
		expect(await slhdsa.verify(sig, msg, pk)).toBe(true);

		const bad = new Uint8Array(sig);
		bad[0] ^= 1;
		expect(await slhdsa.verify(bad, msg, pk)).toBe(false);
	}, 120_000);
});
