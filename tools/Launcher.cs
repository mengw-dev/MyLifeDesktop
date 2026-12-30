using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Windows.Forms;

[assembly: AssemblyTitle("MyLife")]
[assembly: AssemblyDescription("MyLife 私人年鉴启动程序")]
[assembly: AssemblyProduct("MyLife")]
[assembly: AssemblyCompany("mengw-dev")]
[assembly: AssemblyVersion("1.4.9.0")]

internal static class Launcher
{
    [STAThread]
    private static int Main()
    {
        try
        {
            string folder = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "程序文件");
            string exe = Path.Combine(folder, "MyLife.exe");
            if (!File.Exists(exe) ||
                !File.Exists(Path.Combine(folder, "resources", "app", "main", "start.cjs")) ||
                !File.Exists(Path.Combine(folder, "resources", "app", "dist", "index.html")))
                return Explain("没有找到完整的“程序文件”文件夹。\r\n\r\n请先右键点击收到的 ZIP 压缩包，选择“全部解压”，再打开解压后的文件夹，点击两下紫色的 MyLife 图标。\r\n请把启动图标和“程序文件”放在一起。");

            using (Process child = Process.Start(new ProcessStartInfo(exe)
            {
                WorkingDirectory = folder,
                UseShellExecute = false,
                ErrorDialog = false
            }))
            {
                if (child == null) return Explain("程序未能启动，请检查是否已完整解压。");
            }
            return 0;
        }
        catch (Exception error)
        {
            return Explain("请将压缩包完整解压到可以写入的文件夹后重试。\r\n\r\n" + error.Message);
        }
    }

    private static int Explain(string reason)
    {
        MessageBox.Show(reason, "无法打开 MyLife", MessageBoxButtons.OK, MessageBoxIcon.Information);
        return 1;
    }
}
