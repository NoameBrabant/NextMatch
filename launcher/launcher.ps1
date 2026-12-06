# Lanceur de Calendrier Sport : petite fenêtre pour choisir le mode,
# installe les dépendances si besoin, démarre l'app et ouvre le navigateur.

Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()

$Root = Split-Path -Parent $PSScriptRoot
$EnvFile = Join-Path $Root ".env.local"
$Port = 3000
$Url = "http://localhost:$Port"
$AppProfile = Join-Path $Root ".app-profile"
$script:Launch = $null   # rempli au clic sur "Lancer"

# --- Lecture de la config existante (.env.local) -------------------------
function Read-EnvFile {
    $values = @{}
    if (Test-Path $EnvFile) {
        foreach ($line in Get-Content $EnvFile -Encoding UTF8) {
            if ($line -match '^\s*([A-Z_]+)\s*=\s*(.*)\s*$') { $values[$Matches[1]] = $Matches[2] }
        }
    }
    return $values
}

function Write-EnvFile($values) {
    $lines = @("# Généré par le lanceur. Tu peux aussi le modifier à la main.")
    foreach ($k in $values.Keys) { $lines += "$k=$($values[$k])" }
    [System.IO.File]::WriteAllLines($EnvFile, $lines, (New-Object System.Text.UTF8Encoding($false)))
}

$envValues = Read-EnvFile

# --- Couleurs façon Discord -------------------------------------------------
$bg      = [System.Drawing.Color]::FromArgb(21, 22, 28)
$panel   = [System.Drawing.Color]::FromArgb(29, 31, 39)
$muted   = [System.Drawing.Color]::FromArgb(144, 151, 166)
$accent  = [System.Drawing.Color]::FromArgb(139, 124, 246)
$white   = [System.Drawing.Color]::White
$font    = New-Object System.Drawing.Font("Segoe UI", 10)
$fontB   = New-Object System.Drawing.Font("Segoe UI", 10, [System.Drawing.FontStyle]::Bold)
$fontT   = New-Object System.Drawing.Font("Segoe UI", 16, [System.Drawing.FontStyle]::Bold)

# --- Fenêtre ------------------------------------------------------------------
$form = New-Object System.Windows.Forms.Form
$form.Text = "Calendrier Sport"
$form.ClientSize = New-Object System.Drawing.Size(460, 400)
$form.StartPosition = "CenterScreen"
$form.FormBorderStyle = "FixedDialog"
$form.MaximizeBox = $false
$form.BackColor = $bg
$form.ForeColor = $white
$form.Font = $font

$title = New-Object System.Windows.Forms.Label
$title.Text = "Calendrier Sport"
$title.Font = $fontT
$title.AutoSize = $true
$title.Location = New-Object System.Drawing.Point(24, 18)
$form.Controls.Add($title)

$subtitle = New-Object System.Windows.Forms.Label
$subtitle.Text = "Choisis comment lancer l'application"
$subtitle.ForeColor = $muted
$subtitle.AutoSize = $true
$subtitle.Location = New-Object System.Drawing.Point(26, 52)
$form.Controls.Add($subtitle)

# Mode démo
$rbDemo = New-Object System.Windows.Forms.RadioButton
$rbDemo.Text = "Mode démo"
$rbDemo.Font = $fontB
$rbDemo.AutoSize = $true
$rbDemo.Location = New-Object System.Drawing.Point(28, 92)
$form.Controls.Add($rbDemo)

$demoHint = New-Object System.Windows.Forms.Label
$demoHint.Text = "Matchs fictifs, aucune clé nécessaire. Idéal pour tester."
$demoHint.ForeColor = $muted
$demoHint.AutoSize = $true
$demoHint.Location = New-Object System.Drawing.Point(46, 116)
$form.Controls.Add($demoHint)

# Mode réel
$rbReal = New-Object System.Windows.Forms.RadioButton
$rbReal.Text = "Vraies données"
$rbReal.Font = $fontB
$rbReal.AutoSize = $true
$rbReal.Location = New-Object System.Drawing.Point(28, 152)
$form.Controls.Add($rbReal)

$realHint = New-Object System.Windows.Forms.Label
$realHint.Text = "Foot via football-data.org (clé gratuite), LoL via lolesports.com."
$realHint.ForeColor = $muted
$realHint.AutoSize = $true
$realHint.Location = New-Object System.Drawing.Point(46, 176)
$form.Controls.Add($realHint)

$keyLabel = New-Object System.Windows.Forms.Label
$keyLabel.Text = "Clé football-data.org :"
$keyLabel.AutoSize = $true
$keyLabel.Location = New-Object System.Drawing.Point(46, 206)
$form.Controls.Add($keyLabel)

$keyBox = New-Object System.Windows.Forms.TextBox
$keyBox.Location = New-Object System.Drawing.Point(48, 230)
$keyBox.Size = New-Object System.Drawing.Size(380, 26)
$keyBox.BackColor = $panel
$keyBox.ForeColor = $white
$keyBox.BorderStyle = "FixedSingle"
$keyBox.Text = $envValues["FOOTBALL_DATA_API_KEY"]
$form.Controls.Add($keyBox)

$keyLink = New-Object System.Windows.Forms.LinkLabel
$keyLink.Text = "Obtenir une clé gratuite"
$keyLink.LinkColor = $accent
$keyLink.ActiveLinkColor = $white
$keyLink.AutoSize = $true
$keyLink.Location = New-Object System.Drawing.Point(46, 262)
$keyLink.Add_LinkClicked({ Start-Process "https://www.football-data.org/client/register" })
$form.Controls.Add($keyLink)

$status = New-Object System.Windows.Forms.Label
$status.ForeColor = $muted
$status.Size = New-Object System.Drawing.Size(410, 40)
$status.Location = New-Object System.Drawing.Point(26, 292)
$form.Controls.Add($status)

$btn = New-Object System.Windows.Forms.Button
$btn.Text = "Lancer"
$btn.Font = $fontB
$btn.Size = New-Object System.Drawing.Size(410, 40)
$btn.Location = New-Object System.Drawing.Point(26, 340)
$btn.FlatStyle = "Flat"
$btn.FlatAppearance.BorderSize = 0
$btn.BackColor = $accent
$btn.ForeColor = $white
$btn.Cursor = [System.Windows.Forms.Cursors]::Hand
$form.Controls.Add($btn)
$form.AcceptButton = $btn

# Sélection par défaut : dernier mode utilisé
if ($envValues["DEMO_MODE"] -eq "0" -and $envValues["FOOTBALL_DATA_API_KEY"]) { $rbReal.Checked = $true } else { $rbDemo.Checked = $true }

$toggle = { $keyBox.Enabled = $rbReal.Checked; $keyLabel.Enabled = $rbReal.Checked }
$rbDemo.Add_CheckedChanged($toggle)
$rbReal.Add_CheckedChanged($toggle)
& $toggle

function Set-Status($text) {
    $status.Text = $text
    [System.Windows.Forms.Application]::DoEvents()
}

function Test-Server {
    try {
        $r = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 2
        return $r.StatusCode -eq 200
    } catch { return $false }
}

$btn.Add_Click({
    $key = $keyBox.Text.Trim()
    if ($rbReal.Checked -and -not $key) {
        [System.Windows.Forms.MessageBox]::Show("Colle ta clé football-data.org, ou choisis le mode démo.", "Clé manquante") | Out-Null
        return
    }

    $btn.Enabled = $false
    $rbDemo.Enabled = $false
    $rbReal.Enabled = $false
    $keyBox.Enabled = $false

    # 1. Sauvegarde du mode choisi
    $envValues["DEMO_MODE"] = $(if ($rbDemo.Checked) { "1" } else { "0" })
    if ($key) { $envValues["FOOTBALL_DATA_API_KEY"] = $key }
    Write-EnvFile $envValues

    # 2. Si une ancienne instance tourne, on la prévient (le mode change au redémarrage)
    if (Test-Server) {
        [System.Windows.Forms.MessageBox]::Show(
            "L'app tourne déjà. Ferme sa fenêtre puis relance pour changer de mode.`n`nJ'ouvre la version en cours.",
            "Déjà lancée") | Out-Null
        $script:Launch = @{ Server = $null }
        $form.Close()
        return
    }

    # 3. Installation des dépendances au premier lancement
    if (-not (Test-Path (Join-Path $Root "node_modules"))) {
        Set-Status "Première installation des dépendances (1 à 3 minutes)..."
        $p = Start-Process -FilePath "cmd.exe" -ArgumentList "/c", "npm install" -WorkingDirectory $Root -PassThru -WindowStyle Minimized
        while (-not $p.HasExited) { Start-Sleep -Milliseconds 300; [System.Windows.Forms.Application]::DoEvents() }
        if ($p.ExitCode -ne 0) {
            [System.Windows.Forms.MessageBox]::Show("L'installation a échoué. Lance « npm install » dans le dossier pour voir l'erreur.", "Erreur") | Out-Null
            $form.Close()
            return
        }
    }

    # 4. Démarrage du serveur en arrière-plan (invisible)
    Set-Status "Démarrage de l'application..."
    $server = Start-Process -FilePath "cmd.exe" -ArgumentList "/c", "npm run dev -- --port $Port" -WorkingDirectory $Root -WindowStyle Hidden -PassThru

    # 5. On attend que le serveur réponde, puis on ouvre le navigateur
    $deadline = (Get-Date).AddSeconds(90)
    while ((Get-Date) -lt $deadline) {
        if (Test-Server) { break }
        Start-Sleep -Milliseconds 700
        [System.Windows.Forms.Application]::DoEvents()
    }
    $script:Launch = @{ Server = $server }
    $form.Close()
})

# --- Vérification de Node.js ------------------------------------------------
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    $answer = [System.Windows.Forms.MessageBox]::Show(
        "Node.js est nécessaire pour lancer l'application mais n'est pas installé.`n`nOuvrir la page de téléchargement ? (prends la version LTS, puis relance ce lanceur)",
        "Node.js manquant", "YesNo", "Warning")
    if ($answer -eq "Yes") { Start-Process "https://nodejs.org/fr/download" }
    exit
}

[void]$form.ShowDialog()
if (-not $script:Launch) { exit }

# --- Fenêtre de l'app, façon Discord ------------------------------------------
# Edge (présent sur tout Windows) ou Chrome en mode "app" : une fenêtre dédiée,
# sans onglets ni barre d'adresse. Un profil séparé permet de savoir quand
# la fenêtre est fermée, pour arrêter le serveur en même temps.
function Find-AppBrowser {
    $candidates = @(
        "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
        "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
        "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
        "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
        "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
    )
    foreach ($c in $candidates) { if ($c -and (Test-Path $c)) { return $c } }
    return $null
}

$browser = Find-AppBrowser
if ($browser) {
    $appArgs = @(
        "--app=$Url",
        "--user-data-dir=`"$AppProfile`"",
        "--window-size=1280,820",
        "--no-first-run",
        "--no-default-browser-check"
    )
    $window = Start-Process -FilePath $browser -ArgumentList $appArgs -PassThru
    $window.WaitForExit()
    # Le navigateur peut garder des processus en vie : on attend qu'ils utilisent plus le profil
    do {
        Start-Sleep -Seconds 1
        $left = Get-CimInstance Win32_Process -Filter "Name='msedge.exe' OR Name='chrome.exe'" -ErrorAction SilentlyContinue |
            Where-Object { $_.CommandLine -like "*$AppProfile*" }
    } while ($left)
} else {
    # Ni Edge ni Chrome : on ouvre le navigateur par défaut et on laisse tourner
    Start-Process $Url
    [System.Windows.Forms.MessageBox]::Show("L'app est ouverte dans ton navigateur. Clique sur OK pour l'arrêter.", "Calendrier Sport") | Out-Null
}

# Fenêtre fermée : on arrête le serveur (et ses sous-processus)
if ($script:Launch.Server) {
    & taskkill.exe /PID $script:Launch.Server.Id /T /F | Out-Null
}
