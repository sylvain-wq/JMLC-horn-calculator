using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Windows.Forms;

internal static class Launcher
{
    private static readonly string[] Files = {
        "index.html",
        "css/style.css",
        "css/mouse.css",
        "css/fonts/CormorantGaramond-BoldItalic.ttf",
        "css/fonts/OFL.txt",
        "js/calculator.js",
        "js/driver-exit.js",
        "js/profile3d.js",
        "js/directivity.js",
        "js/i18n.js",
        "js/ui.js",
        "js/export.js",
        "js/step-export.js",
        "js/help.js",
        "js/mouse.js",
        "js/vendor/replicad.js",
        "js/vendor/replicad.LICENSE.txt",
        "js/vendor/opencascade.js",
        "js/vendor/opencascade.wasm.js",
        "js/vendor/opencascade.LICENSE.txt",
        "js/vendor/cad.NOTICES.txt",
        "js/vendor/flatbush.LICENSE.txt",
        "js/vendor/flatqueue.LICENSE.txt",
        "js/vendor/opentype.LICENSE.txt",
        "js/vendor/chart.min.js",
        "js/vendor/chart.LICENSE.md"
    };

    [STAThread]
    private static void Main()
    {
        try
        {
            string directory = Path.Combine(Path.GetTempPath(), "JMLC-Calculator-" + Guid.NewGuid().ToString("N"));
            Directory.CreateDirectory(directory);

            Assembly assembly = Assembly.GetExecutingAssembly();
            foreach (string file in Files)
            {
                string destination = Path.Combine(directory, file.Replace('/', Path.DirectorySeparatorChar));
                Directory.CreateDirectory(Path.GetDirectoryName(destination));
                using (Stream source = assembly.GetManifestResourceStream(file))
                {
                    if (source == null)
                        throw new InvalidOperationException("Fichier intégré manquant : " + file);
                    using (FileStream output = new FileStream(destination, FileMode.CreateNew, FileAccess.Write))
                        source.CopyTo(output);
                }
            }

            string url = new Uri(Path.Combine(directory, "index.html")).AbsoluteUri;
            Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
        }
        catch (Exception error)
        {
            MessageBox.Show("Impossible de démarrer la calculatrice JMLC.\n\n" + error.Message,
                "Calculatrice JMLC", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }
}
