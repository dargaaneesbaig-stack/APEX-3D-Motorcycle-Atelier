#!/usr/bin/env python3
"""
Apex 3D Motorcycle Atelier - Direct Vercel Deployer
Deploys static files directly to Vercel via the Vercel REST API without needing Node.js or Git.
"""

import os
import sys
import json
import hashlib
import urllib.request
import urllib.error

PROJECT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_NAME = "apex-3d-motorcycle-atelier"

# Files to upload
INCLUDE_FILES = [
    "index.html",
    "style.css",
    "app.js",
    "favicon.svg",
    "package.json",
    "vercel.json",
    "libs/three.min.js",
    "libs/OrbitControls.js",
    "libs/gsap.min.js"
]

def get_file_sha(filepath):
    h = hashlib.sha1()
    with open(filepath, 'rb') as f:
        while chunk := f.read(8192):
            h.update(chunk)
    return h.hexdigest()

def make_request(url, data=None, headers=None, method='GET'):
    if headers is None:
        headers = {}
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req) as resp:
            return json.loads(resp.read().decode('utf-8'))
    except urllib.error.HTTPError as e:
        error_msg = e.read().decode('utf-8')
        try:
            err_json = json.loads(error_msg)
            print(f"[ERROR] {err_json.get('error', {}).get('message', error_msg)}")
        except Exception:
            print(f"[ERROR] HTTP {e.code}: {error_msg}")
        return None

def main():
    print("=" * 60)
    print("  APEX 3D MOTORCYCLE ATELIER - VERCEL DIRECT DEPLOYMENT")
    print("=" * 60)

    token = os.environ.get("VERCEL_TOKEN")
    if not token:
        print("\nTo deploy directly via Vercel's API, a Vercel Access Token is needed.")
        print("1. Go to: https://vercel.com/account/tokens")
        print("2. Click 'Create Token' and copy it.\n")
        try:
            token = input("Paste your Vercel Token here: ").strip()
        except EOFError:
            token = ""

    if not token:
        print("\n[!] No token provided.")
        print("See VERCEL_DEPLOYMENT.md for the step-by-step GitHub or web deployment options.")
        return

    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json"
    }

    print("\n[1/3] Scanning project files for upload...")
    files_payload = []
    for rel_path in INCLUDE_FILES:
        full_path = os.path.join(PROJECT_DIR, rel_path)
        if not os.path.isfile(full_path):
            continue

        sha = get_file_sha(full_path)
        size = os.path.getsize(full_path)

        with open(full_path, 'rb') as f:
            file_bytes = f.read()

        # Upload file to Vercel file storage first
        upload_headers = {
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/octet-stream",
            "x-vercel-digest": sha,
            "Content-Length": str(size)
        }
        upload_url = "https://api.vercel.com/v2/files"
        req = urllib.request.Request(upload_url, data=file_bytes, headers=upload_headers, method='POST')
        try:
            with urllib.request.urlopen(req) as resp:
                pass
        except urllib.error.HTTPError as e:
            if e.code != 409: # 409 means file already uploaded and cached
                print(f"Warning on file upload {rel_path}: {e}")

        files_payload.append({
            "file": rel_path.replace("\\", "/"),
            "sha": sha,
            "size": size
        })
        print(f"  + Prepared: {rel_path} ({size:,} bytes)")

    print(f"\n[2/3] Creating Vercel Deployment for '{PROJECT_NAME}'...")
    deploy_url = "https://api.vercel.com/v13/deployments"
    deploy_body = json.dumps({
        "name": PROJECT_NAME,
        "files": files_payload,
        "projectSettings": {
            "framework": None
        }
    }).encode('utf-8')

    res = make_request(deploy_url, data=deploy_body, headers=headers, method='POST')
    if not res:
        print("\n[!] Deployment creation failed. Please check your token.")
        return

    deployment_url = res.get("url")
    alias_list = res.get("alias", [])
    prod_url = f"https://{deployment_url}"

    print("\n" + "=" * 60)
    print("  DEPLOYMENT SUCCESSFUL!")
    print("=" * 60)
    print(f"\n  Live URL: {prod_url}")
    for alias in alias_list:
        print(f"  Alias URL: https://{alias}")
    print("\nYour 3D Motorcycle Studio is now live worldwide on Vercel!\n")

if __name__ == '__main__':
    main()
