import json
import subprocess
import sys
import time

# Start the MCP server
server = subprocess.Popen(
    ['node', 'MCP/server.mjs'],
    cwd='D:/project/vabes.app',
    env={
        'VABES_MCP_ALLOWED_PROJECTS': 'pulsatoria',
        'VABES_MCP_STATUS_PROJECTS': 'pulsatoria',
        'VABES_MCP_WORKSPACE_PROJECT': 'pulsatoria',
        'VABES_MCP_KNOWLEDGE_ROOT': 'D:/project/vabes.app/app/lib/claims',
        **{k: v for k, v in __import__('os').environ.items() if k.startswith('VABES_')}
    },
    stdout=subprocess.PIPE,
    stderr=subprocess.PIPE,
    text=True
)

time.sleep(4)

print("=== Server stderr ===")
server.terminate()
out, err = server.communicate(timeout=5)
print("stdout:", out[:500])
print("stderr:", err[:500])
print("exit:", server.returncode)
