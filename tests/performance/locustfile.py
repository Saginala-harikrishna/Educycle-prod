import os
from urllib.parse import urlparse

from locust import HttpUser, between, task
from locust.exception import StopUser

LOOPBACK_HOSTS = {"127.0.0.1", "localhost", "::1"}


class EduCycleBrowseUser(HttpUser):
    wait_time = between(1, 3)

    def on_start(self) -> None:
        parsed_host = urlparse(self.host)
        if parsed_host.scheme != "http" or parsed_host.hostname not in LOOPBACK_HOSTS:
            raise RuntimeError(
                "This load profile only permits a local HTTP backend host."
            )

        token = os.getenv("LOAD_TEST_TOKEN")
        if not token:
            raise StopUser("Set LOAD_TEST_TOKEN for a dedicated local test account.")
        self.client.headers.update({"Authorization": f"Bearer {token}"})

    @task(5)
    def browse_listings(self) -> None:
        response = self.client.get(
            "/listings/",
            params={"limit": 20, "offset": 0},
            name="GET /listings/",
        )
        if response.status_code != 200:
            return

        try:
            listings = response.json()
        except ValueError:
            return
        if listings:
            self.client.get(
                f"/listings/{listings[0]['id']}",
                name="GET /listings/{listing_id}",
            )

    @task(2)
    def search_listings(self) -> None:
        self.client.get(
            "/listings/",
            params={"limit": 20, "offset": 0, "search": "book"},
            name="GET /listings/?search",
        )

    @task(1)
    def browse_reference_data(self) -> None:
        self.client.get("/categories/", name="GET /categories/")
        self.client.get("/colleges/", name="GET /colleges/")
        response = self.client.get("/auth/me", name="GET /auth/me")
        if response.status_code != 200:
            return
        try:
            college_id = response.json().get("college_id")
        except ValueError:
            return
        if college_id:
            self.client.get(
                "/listings/",
                params={
                    "limit": 20,
                    "offset": 0,
                    "college_id": college_id,
                },
                name="GET /listings/?college_id",
            )