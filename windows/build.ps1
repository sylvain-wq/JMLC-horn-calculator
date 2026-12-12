$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe'
if (-not (Test-Path -LiteralPath $compiler -PathType Leaf)) {
    throw "Le compilateur .NET Framework est introuvable : $compiler"
}

$files = @(
    'index.html',
    'css/style.css',
    'css/mouse.css',
    'css/fonts/CormorantGaramond-BoldItalic.ttf',
    'css/fonts/OFL.txt',
    'js/calculator.js',
    'js/driver-exit.js',
    'js/profile3d.js',
    'js/directivity.js',
    'js/i18n.js',
    'js/ui.js',
    'js/export.js',
    'js/step-export.js',
    'js/help.js',
    'js/mouse.js',
    'js/vendor/replicad.js',
    'js/vendor/replicad.LICENSE.txt',
    'js/vendor/opencascade.js',
    'js/vendor/opencascade.wasm.js',
    'js/vendor/opencascade.LICENSE.txt',
    'js/vendor/cad.NOTICES.txt',
    'js/vendor/flatbush.LICENSE.txt',
    'js/vendor/flatqueue.LICENSE.txt',
    'js/vendor/opentype.LICENSE.txt',
    'js/vendor/chart.min.js',
    'js/vendor/chart.LICENSE.md'
)
$arguments = @('/nologo', '/target:winexe', '/platform:anycpu', '/optimize+', '/codepage:65001', '/reference:System.Windows.Forms.dll')
$outputDirectory = Join-Path $root 'dist'
New-Item -ItemType Directory -Force -Path $outputDirectory | Out-Null
$output = Join-Path $outputDirectory 'JMLC-Calculator.exe'
$arguments += "/out:$output"
foreach ($file in $files) {
    $path = Join-Path $root ($file.Replace('/', '\'))
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) {
        throw "Fichier de l'application introuvable : $path"
    }
    $arguments += "/resource:$path,$file"
}
$arguments += (Join-Path $PSScriptRoot 'Launcher.cs')
& $compiler $arguments
if ($LASTEXITCODE -ne 0) {
    throw "La compilation a echoue (code $LASTEXITCODE)."
}
Write-Host "Executable cree : $output"
