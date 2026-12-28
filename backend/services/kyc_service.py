"""Simulated KYC verification helpers and Indian address directory."""

from __future__ import annotations

import hashlib
import re

PAN_REGEX = re.compile(r"^[A-Z]{5}[0-9]{4}[A-Z]{1}$")
AADHAAR_REGEX = re.compile(r"^[0-9]{12}$")

SIMULATED_HOLDER_NAMES = [
    "AARAV MEHTA",
    "PRIYA SHARMA",
    "ROHAN PATEL",
    "ANANYA NAIR",
    "VIKRAM DESHMUKH",
    "NEHA KULKARNI",
    "KARAN JOSHI",
    "DIVYA IYER",
    "SIDDHARTH VERMA",
    "POOJA AGARWAL",
]

INDIAN_ADDRESSES: list[dict[str, str]] = [
    # Ahmedabad
    {
        "id": "amd-01",
        "street": "402, Shivalik Shilp, SG Highway, Bodakdev",
        "city": "Ahmedabad",
        "state": "Gujarat",
        "pincode": "380054",
    },
    {
        "id": "amd-02",
        "street": "14, Navrangpura Cross Road, C.G. Road",
        "city": "Ahmedabad",
        "state": "Gujarat",
        "pincode": "380009",
    },
    {
        "id": "amd-03",
        "street": "B-708, Prahlad Nagar Corporate Park, Satellite",
        "city": "Ahmedabad",
        "state": "Gujarat",
        "pincode": "380015",
    },
    # Mumbai
    {
        "id": "mum-01",
        "street": "1204, Hiranandani Gardens, Powai",
        "city": "Mumbai",
        "state": "Maharashtra",
        "pincode": "400076",
    },
    {
        "id": "mum-02",
        "street": "Suite 502, Bandra Kurla Complex, G Block",
        "city": "Mumbai",
        "state": "Maharashtra",
        "pincode": "400051",
    },
    {
        "id": "mum-03",
        "street": "18, Marine Drive, Churchgate",
        "city": "Mumbai",
        "state": "Maharashtra",
        "pincode": "400020",
    },
    {
        "id": "mum-04",
        "street": "301, Linking Road, Andheri West",
        "city": "Mumbai",
        "state": "Maharashtra",
        "pincode": "400053",
    },
    # Bengaluru
    {
        "id": "blr-01",
        "street": "72, 100 Feet Road, Indiranagar",
        "city": "Bengaluru",
        "state": "Karnataka",
        "pincode": "560038",
    },
    {
        "id": "blr-02",
        "street": "19, 80 Feet Road, 4th Block, Koramangala",
        "city": "Bengaluru",
        "state": "Karnataka",
        "pincode": "560034",
    },
    {
        "id": "blr-03",
        "street": "Tower B, Outer Ring Road, Bellandur",
        "city": "Bengaluru",
        "state": "Karnataka",
        "pincode": "560103",
    },
    {
        "id": "blr-04",
        "street": "45, MG Road, Ashok Nagar",
        "city": "Bengaluru",
        "state": "Karnataka",
        "pincode": "560001",
    },
    # Delhi / NCR
    {
        "id": "del-01",
        "street": "B-12, Inner Circle, Connaught Place",
        "city": "New Delhi",
        "state": "Delhi",
        "pincode": "110001",
    },
    {
        "id": "del-02",
        "street": "24, Aurobindo Marg, Hauz Khas",
        "city": "New Delhi",
        "state": "Delhi",
        "pincode": "110016",
    },
    {
        "id": "del-03",
        "street": "Plot 9, Sector 18, Commercial Belt",
        "city": "Noida",
        "state": "Uttar Pradesh",
        "pincode": "201301",
    },
    {
        "id": "del-04",
        "street": "DLF Cyber City, Phase 2, NH-48",
        "city": "Gurugram",
        "state": "Haryana",
        "pincode": "122002",
    },
    # Pune
    {
        "id": "pnq-01",
        "street": "88, Lane 7, Koregaon Park",
        "city": "Pune",
        "state": "Maharashtra",
        "pincode": "411001",
    },
    {
        "id": "pnq-02",
        "street": "305, Baner Pashan Link Road, Baner",
        "city": "Pune",
        "state": "Maharashtra",
        "pincode": "411045",
    },
    {
        "id": "pnq-03",
        "street": "Phase 1, Rajiv Gandhi Infotech Park, Hinjawadi",
        "city": "Pune",
        "state": "Maharashtra",
        "pincode": "411057",
    },
    # Hyderabad
    {
        "id": "hyd-01",
        "street": "Plot 44, Road No. 36, Jubilee Hills",
        "city": "Hyderabad",
        "state": "Telangana",
        "pincode": "500033",
    },
    {
        "id": "hyd-02",
        "street": "Cyber Towers Road, HITEC City, Madhapur",
        "city": "Hyderabad",
        "state": "Telangana",
        "pincode": "500081",
    },
    # Chennai
    {
        "id": "maa-01",
        "street": "112, Anna Salai, Teynampet",
        "city": "Chennai",
        "state": "Tamil Nadu",
        "pincode": "600018",
    },
    {
        "id": "maa-02",
        "street": "27, LB Road, Adyar",
        "city": "Chennai",
        "state": "Tamil Nadu",
        "pincode": "600020",
    },
    # Kolkata
    {
        "id": "ccu-01",
        "street": "18, Park Street, Mullick Bazar",
        "city": "Kolkata",
        "state": "West Bengal",
        "pincode": "700016",
    },
    {
        "id": "ccu-02",
        "street": "DN-52, Sector V, Salt Lake City",
        "city": "Kolkata",
        "state": "West Bengal",
        "pincode": "700091",
    },
    # Jaipur & Surat
    {
        "id": "jai-01",
        "street": "61, MI Road, C-Scheme",
        "city": "Jaipur",
        "state": "Rajasthan",
        "pincode": "302001",
    },
    {
        "id": "srt-01",
        "street": "210, Dumas Road, Piplod",
        "city": "Surat",
        "state": "Gujarat",
        "pincode": "395007",
    },
]


def resolve_pan_holder_name(pan: str, applicant_name: str | None = None) -> str:
    """Return a deterministic realistic PAN holder name."""
    if applicant_name and applicant_name.strip():
        return " ".join(applicant_name.strip().upper().split())
    digest = int(hashlib.sha256(pan.encode("utf-8")).hexdigest(), 16)
    return SIMULATED_HOLDER_NAMES[digest % len(SIMULATED_HOLDER_NAMES)]


def search_addresses(query: str, limit: int = 8) -> list[dict[str, str]]:
    """Return Indian address suggestions matching all whitespace-separated query tokens."""
    cleaned = query.strip().lower()
    if not cleaned:
        return []

    tokens = cleaned.split()
    matches: list[dict[str, str]] = []

    for addr in INDIAN_ADDRESSES:
        label = f"{addr['street']}, {addr['city']}, {addr['state']} - {addr['pincode']}"
        haystack = label.lower()
        if all(token in haystack for token in tokens):
            matches.append({**addr, "label": label})
            if len(matches) >= limit:
                break

    return matches
