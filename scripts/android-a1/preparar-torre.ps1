#requires -Version 5.1
[CmdletBinding()]
param([switch]$AutorizarTorre, [string]$Parche)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
# Solo la opción explícita AutorizarTorre permite escribir o descargar.
$equipo = Get-CimInstance Win32_ComputerSystem
$cpu = @(Get-CimInstance Win32_Processor | ForEach-Object { $_.Name.Trim() })
$gpu = @(Get-CimInstance Win32_VideoController | ForEach-Object { $_.Name.Trim() })
$ram = [math]::Round($equipo.TotalPhysicalMemory / 1GB, 2)
if (!$equipo.Name -or !$cpu.Count -or !$gpu.Count -or $ram -le 0) { throw 'Hardware sin identificar.' }
Write-Host ("Equipo: {0} | CPU: {1} | RAM: {2} GiB | GPU: {3}" -f $equipo.Name, ($cpu -join ', '), $ram, ($gpu -join ', '))
$esTorre = $cpu.Count -eq 1 -and $cpu[0] -match '^AMD Ryzen 5 5500(?: 6-Core Processor)?$' -and $gpu -contains 'NVIDIA GeForce RTX 3070'
if (!$esTorre) { throw 'Este equipo no coincide con la torre autorizada. Fin.' }
if (!$AutorizarTorre) { Write-Host 'Inventario terminado. No se solicitaron cambios.'; return }

$base = '3c1e4c2b0f20d5b56e37d6c11e68c24e1be4abb3'
$utf8 = New-Object Text.UTF8Encoding($false)
function Sha([byte[]]$Bytes) {
    $hash = [Security.Cryptography.SHA256]::Create()
    try { return [BitConverter]::ToString($hash.ComputeHash($Bytes)).Replace('-','').ToLowerInvariant() }
    finally { $hash.Dispose() }
}
function Run([string]$Program, [string[]]$Arguments) {
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Program devolvió $LASTEXITCODE" }
}
function Refresh-Path {
    $env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User') + ';' + $env:Path
}
function Install-Tool([string]$Id) {
    Run winget.exe @('install','--id',$Id,'--exact','--source','winget','--accept-source-agreements','--accept-package-agreements')
    Refresh-Path
}
if (!$Parche -or !(Test-Path -LiteralPath $Parche -PathType Leaf)) { throw 'Falta la copia privada del parche aprobado, en texto UTF-8.' }
$text = [IO.File]::ReadAllText((Resolve-Path -LiteralPath $Parche).Path).Replace([string][char]13,'').TrimEnd([char]10) + [char]10
if ((Sha ($utf8.GetBytes($text))) -ne '0af2deed509402f8c3ad687e272be615a20d5f368a8cb7fdb97f2a09f298fca1') { throw 'La huella del parche no coincide.' }
$root = Join-Path $env:LOCALAPPDATA 'FletesA1'
$drive = New-Object IO.DriveInfo([IO.Path]::GetPathRoot($root))
Write-Host ("Disco disponible: {0:N1} GiB. Estimación para una ejecución completa: 45-65 GiB. Reserva sugerida: 70 GiB." -f ($drive.AvailableFreeSpace/1GB))
if ($drive.AvailableFreeSpace -lt 45GB) { Write-Warning 'Espacio inferior a la estimación inicial. El uso efectivo depende de los componentes ya instalados.' }
Get-Command winget.exe -ErrorAction Stop | Out-Null
if (!(Get-Command git.exe -ErrorAction SilentlyContinue)) { Install-Tool 'Git.Git' }
$node = Get-Command node.exe -ErrorAction SilentlyContinue
if (!$node -or (& $node.Source -p "process.versions.node.split('.')[0]") -ne '22') {
    Install-Tool 'OpenJS.NodeJS.22'
}
if ((& node.exe -p "process.versions.node.split('.')[0]") -ne '22') { throw 'No se encontró Node 22 activo.' }
Get-Command npm.cmd -ErrorAction Stop | Out-Null
function Find-Java21 {
    $homes = @($env:JAVA_HOME) + @(Get-ChildItem "$env:ProgramFiles\Eclipse Adoptium\jdk-21*" -Directory -ErrorAction SilentlyContinue | ForEach-Object FullName)
    foreach ($candidate in $homes) {
        if ($candidate -and (Test-Path "$candidate\bin\javac.exe") -and (Test-Path "$candidate\release")) {
            if (Select-String -LiteralPath "$candidate\release" -Pattern '^JAVA_VERSION="21[."]' -Quiet) { return $candidate }
        }
    }
}
$java = Find-Java21
if (!$java) { Install-Tool 'EclipseAdoptium.Temurin.21.JDK'; $java = Find-Java21 }
if (!$java) { throw 'JDK 21 no localizado.' }
$env:JAVA_HOME = $java
$env:Path = "$java\bin;" + $env:Path
$run = Join-Path $root ('ensayo-' + [guid]::NewGuid().ToString('N').Substring(0,12))
New-Item -ItemType Directory -Path $run -Force | Out-Null
$delta = Join-Path $run 'privado.patch'
[IO.File]::WriteAllText($delta, $text, $utf8)
$src = Join-Path $run 'origen'
Run git.exe @('clone','--no-checkout','https://github.com/ratatecuala/calculadora-de-costos-log.git',$src)
Run git.exe @('-C',$src,'config','core.autocrlf','false')
Run git.exe @('-C',$src,'checkout','--detach',$base)
Run git.exe @('-C',$src,'apply','--check',$delta)
Run git.exe @('-C',$src,'apply','--index',$delta)
$wrapper = Join-Path $src 'android\gradle\wrapper'
if ((Get-FileHash "$wrapper\gradle-wrapper.jar").Hash -ne '7d3a4ac4de1c32b59bc6a4eb8ecb8e612ccd0cf1ae1e99f66902da64df296172') { throw 'Wrapper Gradle inesperado.' }
$props = "$wrapper\gradle-wrapper.properties"
if ([IO.File]::ReadAllText($props) -notmatch 'gradle-8\.14\.3-all\.zip') { throw 'Distribución Gradle inesperada.' }
[IO.File]::AppendAllText($props, [char]10 + 'distributionSha256Sum=ed1a8d686605fd7c23bdf62c7fc7add1c5b23b2bbc3721e661934ef4a4911d7c' + [char]10, $utf8)
Run git.exe @('-C',$src,'add','android/gradle/wrapper/gradle-wrapper.properties')
Run git.exe @('-C',$src,'-c','user.name=A1 local','-c','user.email=a1@localhost.invalid','-c','commit.gpgsign=false','commit','-m','A1: candidato privado de ensayo con checksum Gradle')
$commit = (Run git.exe @('-C',$src,'rev-parse','HEAD')).Trim()
$sdk = Join-Path $root 'sdk'
$env:ANDROID_HOME = $sdk
$env:ANDROID_SDK_ROOT = $sdk
$env:ANDROID_USER_HOME = Join-Path $root 'usuario-android'
$env:ANDROID_AVD_HOME = Join-Path $root 'avd'
$env:GRADLE_USER_HOME = Join-Path $root 'gradle'
foreach ($dir in @($sdk,$env:ANDROID_USER_HOME,$env:ANDROID_AVD_HOME,$env:GRADLE_USER_HOME)) {
    New-Item -ItemType Directory -Path $dir -Force | Out-Null
}
$tools = Join-Path $sdk 'cmdline-tools\15859902'
if (!(Test-Path "$tools\bin\sdkmanager.bat")) {
    $zip = Join-Path $run 'android-tools.zip'
    Invoke-WebRequest -UseBasicParsing 'https://dl.google.com/android/repository/commandlinetools-win-15859902_latest.zip' -OutFile $zip
    if ((Get-FileHash $zip).Hash -ne '90ae805d20434428bffcb699c290860f19bb5f66a67e6b330067e3de801fb04a') { throw 'Herramientas SDK con checksum distinto al oficial.' }
    Expand-Archive -LiteralPath $zip -DestinationPath "$run\extraido"
    New-Item -ItemType Directory -Path (Split-Path $tools) -Force | Out-Null
    if (Test-Path -LiteralPath $tools) { throw 'Instalación parcial de herramientas SDK; se conservó para diagnóstico.' }
    Move-Item -LiteralPath "$run\extraido\cmdline-tools" -Destination $tools
}
$manager = "$tools\bin\sdkmanager.bat"
# Las licencias oficiales se muestran al propietario en la primera ejecución.
Run $manager @("--sdk_root=$sdk",'--licenses')
$packages = @('platform-tools','emulator','platforms;android-36','build-tools;35.0.0')
foreach ($api in 33..36) { $packages += "system-images;android-$api;google_apis;x86_64" }
Run $manager (@("--sdk_root=$sdk") + $packages)
$avdmanager = "$tools\bin\avdmanager.bat"
foreach ($profile in @('E33','E34','E35','E36','L33')) {
    $name = "FletesA1_$profile"
    $api = $profile.Substring(1)
    $ini = Join-Path $env:ANDROID_AVD_HOME "$name.avd\config.ini"
    if (!(Test-Path -LiteralPath $ini)) {
        'no' | & $avdmanager create avd --name $name --package "system-images;android-$api;google_apis;x86_64" --device 'pixel_7'
        if ($LASTEXITCODE -ne 0) { throw "Falló la creación de $name" }
    }
    $lines = [IO.File]::ReadAllLines($ini)
    $imageLine = @($lines | Where-Object { $_ -match '^image\.sysdir\.1\s*=' }) -join ''
    if ($imageLine.Replace('\','/') -notmatch "system-images/android-$api/google_apis/x86_64") { throw "Imagen inesperada en $name" }
    if ($profile -eq 'L33') {
        $settings = [ordered]@{'hw.ramSize'='2048';'hw.cpu.ncore'='2';'hw.lcd.width'='720';'hw.lcd.height'='1600';'showDeviceFrame'='no';'skin.dynamic'='yes';'skin.name'='720x1600';'skin.path'='_no_skin'}
        $keep = foreach ($line in $lines) { if (!$settings.Contains(($line -split '=',2)[0].Trim())) { $line } }
        $updated = @($keep) + @($settings.Keys | ForEach-Object { "$_=$($settings[$_])" })
        [IO.File]::WriteAllLines($ini, [string[]]$updated, $utf8)
    }
}
Run "$sdk\emulator\emulator.exe" @('-list-avds')
$accel = & "$sdk\emulator\emulator.exe" -accel-check
$accelCode = $LASTEXITCODE
$accel | Set-Content "$run\aceleracion.txt" -Encoding UTF8
if ($accelCode -ne 0) { Write-Warning 'Aceleración pendiente. Se continúa con la compilación y se conserva el diagnóstico.' }
Write-Host "Perfiles en $env:ANDROID_AVD_HOME. No se iniciaron ni se conectó un teléfono."
$records = @()
for ($i=1; $i -le 2; $i++) {
    $work = Join-Path $run "build$i"
    Run git.exe @('-C',$src,'worktree','add','--detach',$work,$commit)
    Push-Location $work
    try {
        Run npm.cmd @('ci','--no-fund','--no-audit')
        Run npm.cmd @('run','android:bases')
        Run npm.cmd @('run','android:apk')
        $meta = Get-Content 'salida-android\medicion-a1-debug.json' -Raw -Encoding UTF8 | ConvertFrom-Json
        $apk = (Resolve-Path 'salida-android\medicion-a1-debug.apk').Path
        $digest = (Get-FileHash $apk).Hash.ToLowerInvariant()
        if ($meta.commit -ne $commit -or $meta.arbolConCambiosLocales -or $digest -ne $meta.sha256 -or !$meta.bundle) { throw 'Trazabilidad de APK incompleta.' }
        $cert = @(Run "$sdk\build-tools\35.0.0\apksigner.bat" @('verify','--verbose','--print-certs',$apk))
        $cert | Set-Content "$run\certificado-$i.txt" -Encoding UTF8
        $manifest = @(Run "$tools\bin\apkanalyzer.bat" @('manifest','print',$apk))
        $manifest | Set-Content "$run\manifiesto-$i.xml" -Encoding UTF8
        [xml]$xml = $manifest -join [Environment]::NewLine
        $ns = 'http://schemas.android.com/apk/res/android'
        $permissions = @($xml.DocumentElement.SelectNodes("*[starts-with(local-name(),'uses-permission')]") | ForEach-Object { $_.GetAttribute('name',$ns) })
        if ($xml.manifest.'uses-sdk'.GetAttribute('minSdkVersion',$ns) -ne '33' -or $xml.manifest.'uses-sdk'.GetAttribute('targetSdkVersion',$ns) -ne '36') { throw 'SDK mínimo u objetivo distinto del acta.' }
        if ($permissions -match '^android\.permission\.(INTERNET|ACCESS_(FINE|COARSE|BACKGROUND)_LOCATION)$') { throw 'Permiso efectivo incompatible con A1.' }
        if ($xml.DocumentElement.GetAttribute('package') -ne 'app.medicion.privada' -or $xml.manifest.application.GetAttribute('allowBackup',$ns) -ne 'false') { throw 'Identidad o respaldo Android incorrectos.' }
        $signerHash = @($cert | ForEach-Object { if ($_ -match '^Signer #1 certificate SHA-256 digest:\s*([a-fA-F0-9]{64})$') { $Matches[1].ToLowerInvariant() } })
        if ($signerHash.Count -ne 1) { throw 'Falta huella del certificado.' }
        $records += [pscustomobject]@{compilacion=$i;commit=$commit;sha256=$digest;certificado=$signerHash[0];apk=$apk;permisos=$permissions}
    } finally { Pop-Location }
}
$records | ConvertTo-Json -Depth 4 | Set-Content "$run\compilaciones.json" -Encoding UTF8
if ($records[0].certificado -ne $records[1].certificado) { throw 'Certificados diferentes. Conservar ambas salidas.' }
function Payload([string]$ArchivePath) {
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $archive = [IO.Compression.ZipFile]::OpenRead($ArchivePath)
    $entries = [Collections.Generic.Dictionary[string,string]]::new([StringComparer]::Ordinal)
    try {
        foreach ($entry in $archive.Entries) {
            if (!$entry.Name -or $entry.FullName -cmatch '^META-INF/(MANIFEST\.MF|[^/]+\.(SF|RSA|DSA|EC))$') { continue }
            $stream = $entry.Open()
            $hash = [Security.Cryptography.SHA256]::Create()
            try { $entries.Add($entry.FullName, [BitConverter]::ToString($hash.ComputeHash($stream))) }
            finally { $hash.Dispose(); $stream.Dispose() }
        }
    } finally { $archive.Dispose() }
    return ,$entries
}
$left = Payload $records[0].apk
$right = Payload $records[1].apk
$diff = @(
    foreach ($key in $left.Keys) {
        if (!$right.ContainsKey($key) -or $left[$key] -ne $right[$key]) { $key }
    }
    foreach ($key in $right.Keys) { if (!$left.ContainsKey($key)) { $key } }
)
$diff | Set-Content "$run\entradas-distintas.txt" -Encoding UTF8
if ($diff.Count) { throw "Contenido distinto entre compilaciones. Revisar $run." }
if ($records[0].sha256 -ne $records[1].sha256) {
    Write-Warning "Contenido de entradas coincidente; queda explicar la diferencia binaria de empaquetado o firma. Evidencia en $run."
} else { Write-Host "Dos compilaciones idénticas. Evidencia en $run." }
Write-Host "Usar exclusivamente la primera APK y su SHA-256 para los seis perfiles."
