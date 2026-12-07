"""Optional live audit. Requires Python with openpyxl, and Node 22+. No data written."""
import io, json, subprocess, urllib.parse, urllib.request
from pathlib import Path
from openpyxl import load_workbook

def fetch(url):
    with urllib.request.urlopen(url, timeout=60) as response:
        return response.read()

book = load_workbook(io.BytesIO(fetch('https://www.cdss.ca.gov/Portals/9/CalFresh/RMP/restaurant-list.xlsx')), read_only=True)
state = list(book['Restaurant List'].values)
assert state[2] == ('Meal Site Name','Street Number','Street Name','Addl Addr','City','Zip','County')
base = 'https://services1.arcgis.com/RLQu0rK7h4kbsBq5/arcgis/rest/services/snap_retailer_location_data/FeatureServer/0/query?'
rows = []
while True:
    params = dict(where="State='CA' AND Store_Type='Restaurant Meals Program'", outFields='*',
                  returnGeometry='false', orderByFields='ObjectId ASC', resultOffset=len(rows),
                  resultRecordCount=1000, f='json')
    page = json.loads(fetch(base + urllib.parse.urlencode(params)))
    batch = [f['attributes'] for f in page['features']]
    rows.extend(batch)
    if not page.get('exceededTransferLimit') and len(batch) < 1000:
        break
    assert batch and len(rows) < 50000
assert len(rows) == len({r['ObjectId'] for r in rows})
assert all(r['State']=='CA' and r['Store_Type']=='Restaurant Meals Program' for r in rows)
subprocess.run(['node', str(Path(__file__).with_name('compare.mjs'))],input=json.dumps([rows,state[3:]]),text=True,check=True)
