"""Build local frost data from NOAA annual/seasonal normals and Census ZCTA Gazetteer.
Usage: python scripts/build-frost-zip-data.py <normals.tar.gz> <zcta.zip> public/data/frost-zcta-2024.json
Requires scipy only to generate, not to serve. Source URLs and selected fields are below.
"""
import csv
from datetime import date
import io
import json
import math
from pathlib import Path
import sys
import tarfile
import zipfile
from scipy.spatial import cKDTree

NOAA = "https://www.ncei.noaa.gov/data/normals-annualseasonal/1991-2020/archive/us-climate-normals_1991-2020_v1.0.1_annualseasonal_multivariate_by-station_c20230404.tar.gz"
CENSUS = "https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2024_Gazetteer/2024_Gaz_zcta_national.zip"
THRESHOLD = 40
EARTH_MILES = 3958.76
LAST = "ANN-TMIN-PRBLST-T32FP50"
FIRST = "ANN-TMIN-PRBFST-T32FP50"


def xyz(lat, lon):
    lat, lon = map(math.radians, [float(lat), float(lon)])
    return math.cos(lat) * math.cos(lon), math.cos(lat) * math.sin(lon), math.sin(lat)


def valid_date(value):
    try:
        return date.fromisoformat("2000-" + (value or "").strip().replace("/", "-")).strftime("%m-%d")
    except ValueError:
        return None


def create(normals, zcta, output):
    stations = []
    coordinates = []
    with tarfile.open(normals, "r|gz") as archive:
        for member in archive:
            if not member.isfile() or not member.name.lower().endswith(".csv"):
                continue
            with archive.extractfile(member) as stream:
                row = next(csv.DictReader(io.StringIO(stream.read().decode("utf-8-sig"))), {})
                last, first = valid_date(row.get(LAST)), valid_date(row.get(FIRST))
                if not last or not first or not row.get("STATION"):
                    continue
                try:
                    position = xyz(row["LATITUDE"], row["LONGITUDE"])
                except (KeyError, ValueError, TypeError):
                    continue
                if not all(math.isfinite(value) for value in position):
                    continue
                stations.append([row["NAME"].removesuffix(" US"), row["STATION"], last, first])
                coordinates.append(position)
    if len(stations) < 100:
        raise ValueError(f"Too few valid NOAA stations: {len(stations)}")
    tree = cKDTree(coordinates)
    zips = {}
    used = {}
    included_stations = []
    with zipfile.ZipFile(zcta) as archive:
        name = next(name for name in archive.namelist() if name.lower().endswith(".txt"))
        with archive.open(name) as stream:
            reader = csv.DictReader(io.TextIOWrapper(stream, encoding="utf-8-sig"), delimiter="\t")
            for raw in reader:
                row = {k.strip(): v.strip() for k, v in raw.items() if k is not None and v is not None}
                chord, index = tree.query(xyz(row["INTPTLAT"], row["INTPTLONG"]))
                distance = 2 * EARTH_MILES * math.asin(min(1, chord / 2))
                if distance > THRESHOLD:
                    continue
                index = int(index)
                _, _, last, first = stations[index]
                # The UI accepts two dates in the same calendar year. A normal
                # January first freeze, or a site freezing through summer,
                # needs manual local guidance, not a reversed growing season.
                if not last < "07-01" <= first:
                    continue
                if index not in used:
                    used[index] = len(included_stations)
                    included_stations.append(stations[index])
                zips[row["GEOID"]] = (used[index], round(distance, 1))
    if len(zips) < 10_000:
        raise ValueError(f"Suspiciously low coverage: {len(zips)} ZIP areas")
    data = {"catalog": "NOAA station normals 1991–2020 / US Census 2024 ZCTA representative points",
            "source": [NOAA, CENSUS], "maxMiles": THRESHOLD, "stations": included_stations, "zips": zips}
    output = Path(output)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(data, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{len(zips)} ZIP areas; {len(included_stations)} NOAA stations; {output.stat().st_size:,} bytes")


if __name__ == "__main__":
    create(*sys.argv[1:])
