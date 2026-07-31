from functools import lru_cache

from nepse_client import NepseClient


@lru_cache(maxsize=1)
def get_client() -> NepseClient:
    client = NepseClient()
    # Match notebook: NEPSE endpoints often need TLS verify disabled
    client.setTLSVerification(False)
    return client
