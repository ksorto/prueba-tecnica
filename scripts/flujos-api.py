#!/usr/bin/env python3
"""Recorre los flujos de la API con admin y manager contra los criterios del PDF.
Salida: tabla Markdown en stdout. Exit 0 = todo pasa, 1 = algún caso falla, 2 = no se pudo medir.
CALIBRATE=1 invierte a propósito una expectativa para confirmar que el instrumento sabe dar rojo."""
import base64, json, os, sys, time, urllib.error, urllib.request

API = os.environ.get('API', 'http://localhost:3000')
CALIBRATE = os.environ.get('CALIBRATE') == '1'
rows, failures = [], 0


def call(method, path, body=None, token=None, bearer=True, headers=None):
    h = {'Content-Type': 'application/json', **(headers or {})}
    if token and bearer:
        h['Authorization'] = f'Bearer {token}'
    data = None if body is None else json.dumps(body).encode()
    req = urllib.request.Request(API + path, data=data, method=method, headers=h)
    try:
        with urllib.request.urlopen(req, timeout=10) as r:
            raw, status, hdrs = r.read(), r.status, dict(r.headers)
    except urllib.error.HTTPError as e:
        raw, status, hdrs = e.read(), e.code, dict(e.headers)
    try:
        return status, (json.loads(raw) if raw else None), hdrs
    except ValueError:
        return status, raw.decode(errors='replace'), hdrs


def check(crit, role, desc, ok, got):
    global failures
    if not ok:
        failures += 1
    rows.append(f'| {len(rows) + 1} | {crit} | {role} | {desc} | {got} | {"✅" if ok else "❌ FALLA"} |')


def jwt_parts(token):
    pad = lambda s: s + '=' * (-len(s) % 4)
    head, payload, _ = token.split('.')
    return json.loads(base64.urlsafe_b64decode(pad(head))), json.loads(base64.urlsafe_b64decode(pad(payload)))


try:
    call('GET', '/health')
except Exception as e:  # noqa: BLE001
    print(f'No se pudo medir: la API no responde en {API} ({e})', file=sys.stderr)
    sys.exit(2)

# ---------- HU-E2 / HU-01: salud y carga ----------
s, b, _ = call('GET', '/health')
check('HU-E2', 'público', '`GET /health` con la BD arriba', s == 200 and b.get('database') == 'up', f'{s}, database={b.get("database")}')
s, b, _ = call('POST', '/load')
if s == 401:
    print('No se pudo medir: la carga sin token solo vale con la BD vacía (docker compose down -v y volver a levantar)', file=sys.stderr)
    sys.exit(2)
check('HU-01 #3, #4', 'público, sin token', '`POST /load`: resumen con filas, aceptadas, rechazadas y totales',
      s in (200, 201) and b['file']['rows'] == 120 and b['file']['accepted'] + b['file']['rejected'] == 120 and len(b['rejections']) == b['file']['rejected'],
      f'{s}; filas={b["file"]["rows"]}, aceptadas={b["file"]["accepted"]}, rechazadas={b["file"]["rejected"]} con motivo cada una; totales={b["totals"]}')
totals = b['totals']

# ---------- HU-03: login ----------
# ---------- HU-03: login ----------
def login(user, pwd):
    return call('POST', '/auth/login', {'username': user, 'password': pwd}, headers={'X-Jwt-Secret': 'secreto-elegido-por-el-cliente'})

s, b, h = login('admin@prueba.local', 'Admin123!')
admin = b.get('accessToken') if isinstance(b, dict) else None
head, payload = jwt_parts(admin) if admin else ({}, {})
check('HU-03 #1, HU-01 #6', 'admin', 'Login con credenciales válidas', s == 200 and head.get('alg') == 'HS256' and payload.get('role') == 'admin',
      f'{s}; alg={head.get("alg")}, rol={payload.get("role")}')
check('Supuesto', 'admin', 'El token expira en 1 hora', payload.get('exp', 0) - payload.get('iat', 0) == 3600, f'exp - iat = {payload.get("exp", 0) - payload.get("iat", 0)} s')
cookie = {k.lower(): v for k, v in h.items()}.get('set-cookie', '')
check('Supuesto', 'admin', 'El login deja la sesión en una cookie httpOnly y SameSite=Lax',
      cookie.startswith(f'accessToken={admin};') and 'httponly' in cookie.lower() and 'samesite=lax' in cookie.lower(), cookie.split(';', 1)[-1].strip())
s, b, _ = login('manager@prueba.local', 'Manager123!')
manager = b.get('accessToken') if isinstance(b, dict) else None
_, mp = jwt_parts(manager) if manager else ({}, {})
check('HU-03 #1, HU-01 #6', 'manager', 'Login con credenciales válidas', s == 200 and mp.get('role') == 'manager', f'{s}; rol={mp.get("role")}')
if not (admin and manager):
    print('No se pudo medir: sin tokens', file=sys.stderr)
    sys.exit(2)
for user, pwd, label in [('admin@prueba.local', 'mala', 'contraseña incorrecta'), ('nadie@prueba.local', 'x', 'usuario inexistente')]:
    s, b, _ = login(user, pwd)
    check('HU-03 #2', '—', f'Login con {label}', s == 401, f'{s} «{b.get("message")}»')
s, b, _ = call('POST', '/auth/login', {'username': 'admin@prueba.local'})
check('HU-03 #2', '—', 'Login sin contraseña', s == 400, f'{s}')

# ---------- HU-01 #5: la carga otra vez (ya hay usuarios) ----------
s, _, _ = call('POST', '/load')
check('Supuesto', 'sin token', '`POST /load` con usuarios ya creados', s == 401, f'{s}')
s, _, _ = call('POST', '/load', token=manager)
check('Supuesto', 'manager', '`POST /load` con usuarios ya creados', s == 403, f'{s}')
s2, b2, _ = call('POST', '/load', token=admin)
check('HU-01 #5', 'admin', '`POST /load` otra vez: no duplica', s2 in (200, 201) and all(v == 0 for v in b2['inserted'].values()) and b2['totals'] == totals,
      f'insertados={b2["inserted"]}, totales iguales={b2["totals"] == totals}')
s, _, _ = call('GET', '/auth/login?username=admin@prueba.local&password=Admin123!')
check('Supuesto', '—', '`GET /auth/login` con credenciales en la URL (reemplazado por POST)', s == 404, f'{s}')

# ---------- HU-03 #3: sin token o token inválido ----------
forged = admin.rsplit('.', 1)[0] + '.firmaFalsa'
for path in ['/products', '/products/1', '/categories', '/categories/BEB/subcategories']:
    s1, _, _ = call('GET', path)
    s2, _, _ = call('GET', path, token=forged)
    check('HU-03 #3', '—', f'`GET {path}` sin token / con token inválido', s1 == 401 and s2 == 401, f'{s1} / {s2}')
s, _, _ = call('POST', '/products', {'upcCode': '000000000000', 'categoryCode': 'BEB', 'subCategoryCode': 'BEB-AGU'})
check('HU-03 #3', '—', '`POST /products` sin token', s == 401, f'{s}')

# ---------- HU-02 / HU-04: consultas, ambos roles ----------
FIELDS = {'upcDescription', 'upcCode', 'categoryCode', 'subCategoryCode', 'dateAdded', 'updatedDate', 'addedBy', 'modifiedBy'}
for role, tok in [('admin', admin), ('manager', manager)]:
    crit = 'HU-02 #1' if role == 'admin' else 'HU-04 #1'
    s, lst, _ = call('GET', '/products', token=tok)
    iso = all(p['dateAdded'].endswith('Z') and p['updatedDate'].endswith('Z') for p in lst)
    check(crit, role, '`GET /products`: todos los productos con sus columnas y fechas UTC ISO 8601', s == 200 and len(lst) == totals['products'] and FIELDS <= set(lst[0]) and iso,
          f'{s}; {len(lst)} de {totals["products"]} productos; fechas con Z: {iso}')
    first = lst[0]
    s, d, _ = call('GET', f'/products/{first["id"]}', token=tok)
    check('HU-02 #2' if role == 'admin' else 'HU-04 #2', role, '`GET /products/:id`: detalle completo', s == 200 and d == first, f'{s}; igual al del listado: {d == first}')
    s, d, _ = call('GET', '/products/999999', token=tok)
    check('HU-02 #3', role, '`GET /products/999999` (no existe)', s == 404, f'{s} «{d.get("message")}»')
    s, cats, _ = call('GET', '/categories', token=tok)
    check('HU-01 #1, HU-02 #6', role, '`GET /categories`', s == 200 and len(cats) > 0, f'{s}; {len(cats)} categorías')
    s, subs, _ = call('GET', '/categories/BEB/subcategories', token=tok)
    codes = [x['code'] if isinstance(x, dict) else x for x in subs]
    check('HU-01 #1, HU-E3', role, '`GET /categories/BEB/subcategories`: solo las de BEB', s == 200 and codes and all(c.startswith('BEB-') for c in codes), f'{s}; {codes}')
s, d, _ = call('GET', '/categories/NOEXISTE/subcategories', token=admin)
check('HU-02 #3', 'admin', '`GET /categories/NOEXISTE/subcategories`', s == 404, f'{s} «{d.get("message")}»')

# ---------- HU-02: escrituras del admin (token en el body) ----------
upc = f'9{int(time.time()) % 10**11:011d}'
base = {'upcCode': upc, 'upcDescription': 'Producto de prueba manual', 'categoryCode': 'BEB', 'subCategoryCode': 'BEB-AGU'}
for missing in ['upcCode', 'categoryCode', 'subCategoryCode']:
    body = {k: v for k, v in base.items() if k != missing}
    s, d, _ = call('POST', '/products', {**body, 'token': admin}, token=admin, bearer=False)
    msg = json.dumps(d, ensure_ascii=False)
    check('HU-02 #4', 'admin', f'`POST /products` sin `{missing}`', s == 400 and missing in msg, f'{s}; el mensaje nombra `{missing}`: {missing in msg}')
s, d, _ = call('POST', '/products', {**base, 'upcCode': '12345', 'token': admin}, token=admin, bearer=False)
check('HU-02 #4', 'admin', '`POST /products` con UPC de 5 dígitos', s == 400, f'{s}')
s, d, _ = call('POST', '/products', {**base, 'subCategoryCode': 'LAC-LEC', 'token': admin}, token=admin, bearer=False)
check('HU-02 #6', 'admin', '`POST /products` con SubCategoría de otra Categoría', s == 400, f'{s} «{d.get("message")}»')
audit = {'dateAdded': '2000-01-01T00:00:00Z', 'updatedDate': '2000-01-01T00:00:00Z', 'addedBy': 'otro', 'modifiedBy': 'otro'}
s, created, _ = call('POST', '/products', {**base, **audit, 'token': admin}, token=admin, bearer=False)
ok = s == 201 and created['addedBy'] == 'admin@prueba.local' and created['dateAdded'].startswith(time.strftime('%Y', time.gmtime())) and created['dateAdded'].endswith('Z')
check('HU-02 #7, #9', 'admin', '`POST /products` válido, token en el body y auditoría enviada por el cliente', ok,
      f'{s}; addedBy={created.get("addedBy")}, dateAdded={created.get("dateAdded")} (el cliente mandó «otro» y 2000)')
pid = created['id']
s, d, _ = call('POST', '/products', {**base, 'token': admin}, token=admin, bearer=False)
check('HU-02 #5', 'admin', '`POST /products` con un UPC que ya existe', s == 409, f'{s} «{d.get("message")}»')
s, d, _ = call('PUT', f'/products/{pid}', {**base, 'upcDescription': 'Editado con PUT', 'token': admin}, token=admin, bearer=False)
check('HU-02 #7, #9', 'admin', '`PUT /products/:id` válido', s == 200 and d['upcDescription'] == 'Editado con PUT' and d['modifiedBy'] == 'admin@prueba.local', f'{s}; modifiedBy={d.get("modifiedBy")}')
s, d, _ = call('PUT', f'/products/{pid}', {'upcDescription': 'sin obligatorios', 'token': admin}, token=admin, bearer=False)
check('HU-02 #4', 'admin', '`PUT /products/:id` sin los obligatorios', s == 400, f'{s}')
s, d, _ = call('PATCH', f'/products/{pid}', {'upcDescription': 'Editado con PATCH', 'token': admin}, token=admin, bearer=False)
check('HU-02 #7', 'admin', '`PATCH /products/:id` parcial', s == 200 and d['upcDescription'] == 'Editado con PATCH' and d['upcCode'] == upc, f'{s}')
for method in ['PUT', 'DELETE']:
    s, d, _ = call(method, '/products/999999', {**base, 'token': admin}, token=admin, bearer=False)
    check('HU-02 #3', 'admin', f'`{method} /products/999999` (no existe)', s == 404, f'{s} «{d.get("message")}»')

# ---------- HU-03 #5 / HU-04 #4: el manager no escribe ----------
expected_forbidden = 200 if CALIBRATE else 403  # calibración: esta expectativa está mal a propósito
for method, path, body in [('POST', '/products', {**base, 'upcCode': '9' + upc[1:][::-1]}), ('PUT', f'/products/{pid}', base),
                           ('PATCH', f'/products/{pid}', {'upcDescription': 'hackeado'}), ('DELETE', f'/products/{pid}', {})]:
    s1, _, _ = call(method, path, {**body, 'token': manager}, token=manager, bearer=False)
    s2, _, _ = call(method, path, body, token=manager)
    check('HU-03 #5, HU-04 #4', 'manager', f'`{method} {path.replace(str(pid), ":id")}` (token en el body / en Bearer)', s1 == expected_forbidden and s2 == expected_forbidden, f'{s1} / {s2}')
s, d, _ = call('GET', f'/products/{pid}', token=admin)
check('HU-04 #4', 'manager', 'Después de los intentos, el producto sigue igual', s == 200 and d['upcDescription'] == 'Editado con PATCH', f'{s}; descripción={d.get("upcDescription")}')

# ---------- HU-02 #8: eliminar ----------
s, _, _ = call('GET', f'/products/{pid}/delete', token=admin)
s_after, _, _ = call('GET', f'/products/{pid}', token=admin)
check('Supuesto', 'admin', '`GET /products/:id/delete` (reemplazado por DELETE): no borra', s == 404 and s_after == 200, f'{s}; el producto sigue: {s_after == 200}')
s, _, _ = call('DELETE', f'/products/{pid}', {'token': admin}, token=admin, bearer=False)
s_after, _, _ = call('GET', f'/products/{pid}', token=admin)
check('HU-02 #8, #9', 'admin', '`DELETE /products/:id` con el token en el body', s in (200, 204) and s_after == 404, f'{s}; después GET={s_after}')

# ---------- CORS ----------
def preflight(origin):
    _, _, h = call('OPTIONS', '/products', headers={'Origin': origin, 'Access-Control-Request-Method': 'POST'})
    h = {k.lower(): v for k, v in h.items()}
    return h.get('access-control-allow-origin'), h.get('access-control-allow-credentials')

acao, creds = preflight('http://localhost:3001')
check('Supuesto', '—', 'CORS desde el Front (con credenciales)', acao == 'http://localhost:3001' and creds == 'true', f'allow-origin={acao}, credentials={creds}')
acao, _ = preflight('http://otro-origen.example')
check('Supuesto', '—', 'CORS desde otro origen: no se permite', acao != 'http://otro-origen.example' and acao != '*', f'allow-origin={acao}')

print('| # | Criterio | Rol | Caso | Obtenido | Resultado |')
print('|---|---|---|---|---|---|')
print('\n'.join(rows))
print(f'\n{len(rows) - failures} de {len(rows)} casos pasan.')
sys.exit(1 if failures else 0)
