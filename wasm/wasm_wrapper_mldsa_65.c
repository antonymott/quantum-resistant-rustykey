#include <emscripten.h>
#include <stddef.h>
#include <stdint.h>

#define MLD_CONFIG_PARAMETER_SET 65
#define MLD_CONFIG_NAMESPACE_PREFIX mldsa65
#include "mldsa_native.h"

/*
 * FIPS 204 pure ML-DSA with an empty context binds M' = 0x00 || 0x00 || M.
 * signature_internal / verify_internal expect that prefix in `pre`; a NULL
 * prefix is the internal unprefixed format and does not interoperate.
 */
static size_t
mldsa65_empty_context_prefix(uint8_t pre[MLD_DOMAIN_SEPARATION_MAX_BYTES])
{
	return mldsa65_prepare_domain_separation_prefix(pre, NULL, 0, NULL, 0,
		MLD_PREHASH_NONE);
}

EMSCRIPTEN_KEEPALIVE
int
mldsa65_public_key_bytes(void)
{
	return (int)MLDSA_PUBLICKEYBYTES(65);
}

EMSCRIPTEN_KEEPALIVE
int
mldsa65_private_key_bytes(void)
{
	return (int)MLDSA_SECRETKEYBYTES(65);
}

EMSCRIPTEN_KEEPALIVE
int
mldsa65_signature_bytes(void)
{
	return (int)MLDSA_BYTES(65);
}

EMSCRIPTEN_KEEPALIVE
int
mldsa65_seed_bytes(void)
{
	return (int)MLDSA_SEEDBYTES;
}

EMSCRIPTEN_KEEPALIVE
int
mldsa65_random_bytes(void)
{
	return (int)MLDSA_RNDBYTES;
}

EMSCRIPTEN_KEEPALIVE
int
mldsa65_keypair_seeded(uint8_t *pk, uint8_t *sk, const uint8_t *seed)
{
	return mldsa65_keypair_internal(pk, sk, seed);
}

EMSCRIPTEN_KEEPALIVE
int
mldsa65_sign_seeded(uint8_t *sig, const uint8_t *msg, size_t msg_len,
	const uint8_t *sk, const uint8_t *rnd)
{
	uint8_t pre[MLD_DOMAIN_SEPARATION_MAX_BYTES];
	size_t sig_len;
	size_t pre_len;
	int rc;

	pre_len = mldsa65_empty_context_prefix(pre);
	if (pre_len == 0) {
		return MLD_ERR_FAIL;
	}

	sig_len = MLDSA_BYTES(65);
	rc = mldsa65_signature_internal(sig, &sig_len, msg, msg_len, pre, pre_len,
		rnd, sk, 0);
	if (rc != 0) {
		return rc;
	}
	return sig_len == MLDSA_BYTES(65) ? 0 : MLD_ERR_FAIL;
}

EMSCRIPTEN_KEEPALIVE
int
mldsa65_verify_signature(const uint8_t *sig, size_t sig_len, const uint8_t *msg,
	size_t msg_len, const uint8_t *pk)
{
	uint8_t pre[MLD_DOMAIN_SEPARATION_MAX_BYTES];
	size_t pre_len;

	pre_len = mldsa65_empty_context_prefix(pre);
	if (pre_len == 0) {
		return MLD_ERR_FAIL;
	}
	return mldsa65_verify_internal(sig, sig_len, msg, msg_len, pre, pre_len, pk,
		0);
}
