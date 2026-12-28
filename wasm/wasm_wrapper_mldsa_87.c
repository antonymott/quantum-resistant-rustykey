#include <emscripten.h>
#include <stddef.h>
#include <stdint.h>

#define MLD_CONFIG_PARAMETER_SET 87
#define MLD_CONFIG_NAMESPACE_PREFIX mldsa87
#include "mldsa_native.h"

/*
 * FIPS 204 pure ML-DSA with an empty context binds M' = 0x00 || 0x00 || M.
 * signature_internal / verify_internal expect that prefix in `pre`; a NULL
 * prefix is the internal unprefixed format and does not interoperate.
 */
static size_t
mldsa87_empty_context_prefix(uint8_t pre[MLD_DOMAIN_SEPARATION_MAX_BYTES])
{
	return mldsa87_prepare_domain_separation_prefix(pre, NULL, 0, NULL, 0,
		MLD_PREHASH_NONE);
}

EMSCRIPTEN_KEEPALIVE
int
mldsa87_public_key_bytes(void)
{
	return (int)MLDSA_PUBLICKEYBYTES(87);
}

EMSCRIPTEN_KEEPALIVE
int
mldsa87_private_key_bytes(void)
{
	return (int)MLDSA_SECRETKEYBYTES(87);
}

EMSCRIPTEN_KEEPALIVE
int
mldsa87_signature_bytes(void)
{
	return (int)MLDSA_BYTES(87);
}

EMSCRIPTEN_KEEPALIVE
int
mldsa87_seed_bytes(void)
{
	return (int)MLDSA_SEEDBYTES;
}

EMSCRIPTEN_KEEPALIVE
int
mldsa87_random_bytes(void)
{
	return (int)MLDSA_RNDBYTES;
}

EMSCRIPTEN_KEEPALIVE
int
mldsa87_keypair_seeded(uint8_t *pk, uint8_t *sk, const uint8_t *seed)
{
	return mldsa87_keypair_internal(pk, sk, seed);
}

EMSCRIPTEN_KEEPALIVE
int
mldsa87_sign_seeded(uint8_t *sig, const uint8_t *msg, size_t msg_len,
	const uint8_t *sk, const uint8_t *rnd)
{
	uint8_t pre[MLD_DOMAIN_SEPARATION_MAX_BYTES];
	size_t sig_len;
	size_t pre_len;
	int rc;

	pre_len = mldsa87_empty_context_prefix(pre);
	if (pre_len == 0) {
		return MLD_ERR_FAIL;
	}

	sig_len = MLDSA_BYTES(87);
	rc = mldsa87_signature_internal(sig, &sig_len, msg, msg_len, pre, pre_len,
		rnd, sk, 0);
	if (rc != 0) {
		return rc;
	}
	return sig_len == MLDSA_BYTES(87) ? 0 : MLD_ERR_FAIL;
}

EMSCRIPTEN_KEEPALIVE
int
mldsa87_verify_signature(const uint8_t *sig, size_t sig_len, const uint8_t *msg,
	size_t msg_len, const uint8_t *pk)
{
	uint8_t pre[MLD_DOMAIN_SEPARATION_MAX_BYTES];
	size_t pre_len;

	pre_len = mldsa87_empty_context_prefix(pre);
	if (pre_len == 0) {
		return MLD_ERR_FAIL;
	}
	return mldsa87_verify_internal(sig, sig_len, msg, msg_len, pre, pre_len, pk,
		0);
}
