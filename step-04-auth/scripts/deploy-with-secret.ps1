# First deploy of a new Worker: cf refuses to create it until BETTER_AUTH_SECRET exists,
# and the secret can only come with that first deploy, in a secrets file.
#
# This makes a fresh random secret (never printed), writes it to a temporary git-ignored
# file, deploys with it, and deletes the file whatever happens. After the first deploy,
# change the secret with `cf workers secrets update BETTER_AUTH_SECRET --type secret_text`.
$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)
$file = Join-Path (Get-Location) ".dev.vars.deploy"
try {
	$secret = node -e "process.stdout.write(require('crypto').randomBytes(32).toString('base64url'))"
	if ($secret.Length -lt 40) { throw "Could not make a secret with node." }
	# UTF-8 without a byte-order mark, so cf reads the name correctly.
	[IO.File]::WriteAllText($file, "BETTER_AUTH_SECRET=$secret`n", (New-Object System.Text.UTF8Encoding $false))
	Remove-Variable secret
	npx cf deploy --secrets-file $file
	if ($LASTEXITCODE -ne 0) { throw "cf deploy failed (exit code $LASTEXITCODE). Read the error above." }
}
finally {
	Remove-Item $file -ErrorAction SilentlyContinue
	Write-Host "Temporary secrets file removed."
}
