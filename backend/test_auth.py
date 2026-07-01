import json
import urllib.request
import http.cookiejar
import uuid

url = 'http://127.0.0.1:8080'
jar = http.cookiejar.CookieJar()
opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
email = f'copilot-test-{uuid.uuid4().hex[:8]}@example.com'

try:
    print('REGISTER', email)
    payload = {'email': email, 'password': 'Password123!', 'name': 'Copilot Test User'}
    req = urllib.request.Request(f'{url}/auth/register', data=json.dumps(payload).encode('utf-8'), headers={'Content-Type': 'application/json'})
    with opener.open(req) as resp:
        print(resp.status)
        print(resp.read().decode())

    print('LOGIN')
    payload = {'email': email, 'password': 'Password123!'}
    print('LOGIN PAYLOAD', payload)
    req = urllib.request.Request(f'{url}/auth/login', data=json.dumps(payload).encode('utf-8'), headers={'Content-Type': 'application/json'})
    with opener.open(req) as resp:
        print('LOGIN STATUS', resp.status)
        print(resp.read().decode())

    print('COOKIE JAR', [(c.name, c.value, c.domain, c.path) for c in jar])

    print('ME')
    req = urllib.request.Request(f'{url}/me', headers={'Accept': 'application/json'})
    with opener.open(req) as resp:
        print(resp.status)
        print(resp.read().decode())
except urllib.error.HTTPError as err:
    print('HTTP ERROR', err.code)
    print(err.read().decode())
except Exception as err:
    print('ERROR', err)
