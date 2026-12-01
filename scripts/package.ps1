$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
$packageJsonPath = Join-Path $repoRoot "package.json"

if (-not (Test-Path -LiteralPath $packageJsonPath)) {
    throw "package.json was not found."
}

$package = Get-Content -LiteralPath $packageJsonPath -Raw | ConvertFrom-Json
$version = $package.version

if ([string]::IsNullOrWhiteSpace($version)) {
    throw "Could not read project version from package.json."
}

Add-Type -AssemblyName System.IO.Compression

$targets = @("firefox", "chromium")

foreach ($target in $targets) {
    $source = Join-Path $repoRoot "dist\$target"
    $manifestPath = Join-Path $source "manifest.json"

    if (-not (Test-Path -LiteralPath $manifestPath)) {
        throw "Missing manifest.json in dist\$target. Run npm run build:all first."
    }

    $manifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json

    if ($manifest.version -ne $version) {
        throw "Version mismatch in dist\$target. Expected $version, found $($manifest.version)."
    }

    $zipPath = Join-Path $repoRoot "KeyFix-AI-$target-v$version.zip"

    if (Test-Path -LiteralPath $zipPath) {
        Remove-Item -LiteralPath $zipPath -Force
    }

    $zipStream = [System.IO.File]::Open(
        $zipPath,
        [System.IO.FileMode]::CreateNew
    )

    $archive = [System.IO.Compression.ZipArchive]::new(
        $zipStream,
        [System.IO.Compression.ZipArchiveMode]::Create
    )

    try {
        Get-ChildItem -LiteralPath $source -Recurse -File | ForEach-Object {
            $relative = $_.FullName.Substring($source.Length).
                TrimStart([char[]]@([char]'\', [char]'/')).
                Replace('\', '/')

            $entry = $archive.CreateEntry(
                $relative,
                [System.IO.Compression.CompressionLevel]::Optimal
            )

            $entryStream = $entry.Open()
            $fileStream = [System.IO.File]::OpenRead($_.FullName)

            try {
                $fileStream.CopyTo($entryStream)
            }
            finally {
                $fileStream.Dispose()
                $entryStream.Dispose()
            }
        }
    }
    finally {
        $archive.Dispose()
        $zipStream.Dispose()
    }

    $check = [System.IO.Compression.ZipFile]::OpenRead($zipPath)

    try {
        $manifestEntry = $check.GetEntry("manifest.json")
        $invalidPaths = @($check.Entries | Where-Object { $_.FullName.Contains('\') })

        if ($null -eq $manifestEntry) {
            throw "manifest.json is not at the ZIP root: $zipPath"
        }

        if ($invalidPaths.Count -gt 0) {
            throw "ZIP contains invalid backslash paths: $zipPath"
        }
    }
    finally {
        $check.Dispose()
    }

    Write-Host "Created and verified: $zipPath" -ForegroundColor Green
}

Write-Host "All browser packages completed successfully." -ForegroundColor Cyan
