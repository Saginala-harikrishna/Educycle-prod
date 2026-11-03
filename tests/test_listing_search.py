from datetime import UTC, datetime
from uuid import UUID

import pytest

from models.category import Category
from models.college import College
from models.listing import Listing
from models.users import User
from services.listing_services import get_listings


@pytest.fixture
def listing_search_data(db_session):
    primary_college = College(
        name="Search Test College",
        city="Search City",
        state="Search State",
    )
    other_college = College(
        name="Other Search College",
        city="Other City",
        state="Other State",
    )
    db_session.add_all([primary_college, other_college])
    db_session.flush()

    viewer = User(
        email="search-viewer@example.com",
        password_hash="unused-test-hash",
        full_name="Search Viewer",
        college_id=primary_college.id,
        role="student",
        status="active",
    )
    primary_seller = User(
        email="search-seller@example.com",
        password_hash="unused-test-hash",
        full_name="Search Seller",
        college_id=primary_college.id,
        role="student",
        status="active",
    )
    other_seller = User(
        email="other-search-seller@example.com",
        password_hash="unused-test-hash",
        full_name="Other Search Seller",
        college_id=other_college.id,
        role="student",
        status="active",
    )
    books = Category(name="Search Books", slug="search-books")
    science = Category(name="Search Science", slug="search-science")
    db_session.add_all([viewer, primary_seller, other_seller, books, science])
    db_session.flush()

    tie_timestamp = datetime(2025, 1, 3, tzinfo=UTC)
    records = [
        (101, primary_seller, primary_college, books, "Calculus Workbook", "Green cover", "active", tie_timestamp),
        (102, primary_seller, primary_college, science, "Physics Notes", "A neutral lab manual", "active", datetime(2025, 1, 2, tzinfo=UTC)),
        (103, primary_seller, primary_college, science, "Notebook Calculus", "Plain paper", "active", tie_timestamp),
        (104, primary_seller, primary_college, books, "Calculus Archived", "Old edition", "sold", datetime(2025, 1, 6, tzinfo=UTC)),
        (105, other_seller, other_college, books, "Calculus Foreign", "Outside campus", "active", datetime(2025, 1, 7, tzinfo=UTC)),
        (106, viewer, primary_college, books, "Calculus Self", "Own listing", "active", datetime(2025, 1, 8, tzinfo=UTC)),
        (107, primary_seller, primary_college, books, "Cost is 100% pure", "Percent sign", "active", datetime(2025, 1, 1, tzinfo=UTC)),
        (108, primary_seller, primary_college, books, "1000 cotton notes", "Underscore wildcard candidate", "active", datetime(2025, 1, 2, tzinfo=UTC)),
        (109, primary_seller, primary_college, science, "C++ handbook", "Plus signs", "active", datetime(2025, 1, 4, tzinfo=UTC)),
    ]
    for record_id, seller, college, category, title, description, status, created_at in records:
        db_session.add(
            Listing(
                id=UUID(int=record_id),
                seller_id=seller.id,
                college_id=college.id,
                category_id=category.id,
                title=title,
                description=description,
                price=10,
                listing_type="sale",
                item_condition="good",
                status=status,
                created_at=created_at,
                updated_at=created_at,
            )
        )
    db_session.commit()

    return {
        "db": db_session,
        "viewer_id": viewer.id,
        "primary_college_id": primary_college.id,
        "other_college_id": other_college.id,
        "books_id": books.id,
    }


def search_listings(data, **filters):
    return get_listings(
        db=data["db"],
        exclude_seller_id=data["viewer_id"],
        **filters,
    )


def listing_ids(listings):
    return [listing.id.int for listing in listings]


def test_search_is_case_insensitive_and_matches_partial_titles(listing_search_data):
    data = listing_search_data

    results = search_listings(data, search="cALCULuS")
    partial_results = search_listings(data, search="culus")

    assert listing_ids(results) == [103, 101]
    assert listing_ids(partial_results) == [103, 101]


def test_search_is_case_insensitive_for_descriptions(listing_search_data):
    results = search_listings(listing_search_data, search="gReEn")

    assert listing_ids(results) == [101]


def test_search_with_no_match_returns_no_listings(listing_search_data):
    results = search_listings(listing_search_data, search="no-such-item")

    assert results == []


def test_empty_and_whitespace_search_preserve_match_all_behavior(listing_search_data):
    data = listing_search_data

    empty_results = search_listings(data, search="")
    whitespace_results = search_listings(data, search="   ")

    expected_ids = [109, 103, 101, 108, 102, 107]
    assert listing_ids(empty_results) == expected_ids
    assert listing_ids(whitespace_results) == expected_ids


def test_search_combines_category_and_college_restrictions(listing_search_data):
    data = listing_search_data

    by_category = search_listings(
        data,
        search="calculus",
        category_id=data["books_id"],
    )
    by_visible_college = search_listings(
        data,
        search="calculus",
        college_id=data["primary_college_id"],
    )
    by_other_college = search_listings(
        data,
        search="calculus",
        college_id=data["other_college_id"],
    )

    assert listing_ids(by_category) == [101]
    assert listing_ids(by_visible_college) == [103, 101]
    assert by_other_college == []


def test_search_preserves_active_status_and_owner_visibility(listing_search_data):
    results = search_listings(listing_search_data, search="calculus")

    assert listing_ids(results) == [103, 101]


def test_search_sorts_before_applying_pagination(listing_search_data):
    data = listing_search_data

    first_page = search_listings(data, search="calculus", limit=1, offset=0)
    second_page = search_listings(data, search="calculus", limit=1, offset=1)

    assert listing_ids(first_page) == [103]
    assert listing_ids(second_page) == [101]


def test_search_preserves_like_metacharacters_as_pattern_characters(listing_search_data):
    data = listing_search_data

    percent_results = search_listings(data, search="100%")
    underscore_results = search_listings(data, search="100_")
    plus_results = search_listings(data, search="C++")

    assert listing_ids(percent_results) == [108, 107]
    assert listing_ids(underscore_results) == [108, 107]
    assert listing_ids(plus_results) == [109]