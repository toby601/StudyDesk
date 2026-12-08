using System;
using Microsoft.Win32;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Security.Cryptography;
using System.Diagnostics;
using System.Drawing;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Collections.Generic;
using System.Linq;
[assembly: AssemblyTitle("StudyDesk Setup")]
[assembly: AssemblyProduct("StudyDesk")]
[assembly: AssemblyVersion("0.3.0.9")]
[assembly: AssemblyInformationalVersion(Payload.Version)]
class Setup : Form {
    static string label = "StudyDesk " + Payload.Version;
    static string root, menu, desktop;
    static bool testing;
    readonly ProgressBar progress = new ProgressBar { Left=26, Top=201, Width=418, Height=10 };
    readonly CheckBox shortcut = new CheckBox { Left=26, Top=157, Width=410, Text="在桌面创建此版本的快捷方式", Checked=true };
    readonly Button install = new Button { Left=303, Top=232, Width=140, Height=38, Text="安装" };
    readonly Label status = new Label { Left=26, Top=232, Width=265, Height=46, Text="仅当前用户 · 无需管理员权限" };
    bool busy, done;
    static string Target { get { return Path.Combine(root,Payload.Version); } }
    static string Exe { get { return Path.Combine(Target,"StudyDesk.exe"); } }
    Setup() {
        Text="StudyDesk 安装"; Font=new Font("Microsoft YaHei UI",10);
        StartPosition=FormStartPosition.CenterScreen; FormBorderStyle=FormBorderStyle.FixedDialog;
        MaximizeBox=false; ClientSize=new Size(470,290); BackColor=Color.White;
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        Controls.Add(new Label { Left=24, Top=20, Width=425, Height=38, Text=label, Font=new Font(Font.FontFamily,16,FontStyle.Bold) });
        Controls.Add(new Label { Left=26, Top=69, Width=418, Height=84, Text="安装前请退出旧版并备份资料库。安装程序会保留旧版和学习数据。\n"+Target });
        Controls.AddRange(new Control[]{progress,shortcut,install,status});
        FormClosing+=(s,e)=>{ if(busy)e.Cancel=true; };
        install.Click+=async (s,e)=>{
            if(done) {
                try { Process.Start(new ProcessStartInfo(Exe){WorkingDirectory=Target,UseShellExecute=false}); Close(); }
                catch(Exception x){MessageBox.Show(x.Message);}
                return;
            }
            busy=true; install.Enabled=shortcut.Enabled=false;
            try {
                status.Text="正在校验并安装…";
                await Task.Run(()=>Extract(n=>BeginInvoke(new Action(()=>progress.Value=n))));
                Links(shortcut.Checked);
                done=true; install.Text="打开 StudyDesk"; status.Text="安装完成，可从开始菜单打开。";
            } catch(Exception x) {
                status.Text="安装未完成，请检查后重试。"; shortcut.Enabled=true;
                MessageBox.Show(x is PathTooLongException ? "路径过长。请将免安装 ZIP 解压到较短的本地路径。" : x.Message,Text,MessageBoxButtons.OK,MessageBoxIcon.Warning);
            } finally {busy=false;install.Enabled=true;}
        };
    }
    static string Hash(Stream input) {
        using(var h=SHA256.Create())return BitConverter.ToString(h.ComputeHash(input)).Replace("-","").ToLowerInvariant();
    }
    static void CheckDir(string path) {
        Directory.CreateDirectory(path);
        if((File.GetAttributes(path)&FileAttributes.ReparsePoint)!=0)throw new IOException("无法使用重定向目录 "+path);
    }
    static void Extract(Action<int> tick) {
        if(!testing && Process.GetProcessesByName("StudyDesk").Length>0)throw new IOException("请完全退出 StudyDesk 后重试，包括系统托盘里的程序。");
        CheckDir(root);
        bool existing=Directory.Exists(Target);
        if(existing)CheckDir(Target);
        // Keep staging no longer than the version directory on legacy MAX_PATH systems.
        string stage=Path.Combine(root,Path.GetRandomFileName());
        if(Directory.Exists(stage)||File.Exists(stage))throw new IOException("临时目录冲突，请重试。");
        Directory.CreateDirectory(stage);
        CheckDir(stage);
        try {
            using(var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream("StudyDesk.zip")){
                if(Hash(stream)!=Payload.Hash)throw new InvalidDataException("安装包校验失败，请从可信来源重新下载。");
                stream.Position=0; tick(12);
                using(var zip=new ZipArchive(stream,ZipArchiveMode.Read)){
                    int i=0;
                    foreach(var e in zip.Entries) {
                        if(!e.FullName.StartsWith("StudyDesk/",StringComparison.Ordinal))continue;
                        var name=e.FullName.Substring(10);
                        if(name.Length==0 || name.Contains(":") || name.Contains("\\") || name.Split('/').Any(x=>x==""||x=="."||x==".."))throw new InvalidDataException("无效文件路径");
                        var dest=Path.Combine(existing?Target:stage,name.Replace('/','\\'));
                        if(existing){
                            if(!File.Exists(dest))throw new IOException("此版本文件不完整。请先将原程序目录改名，再重新安装。\n"+Target);
                            using(var a=e.Open())using(var b=File.OpenRead(dest))
                                if(Hash(a)!=Hash(b))throw new IOException("已有同版本文件与安装包不符。请先将原程序目录改名。\n"+Target);
                        } else {
                            Directory.CreateDirectory(Path.GetDirectoryName(dest));
                            using(var a=e.Open())using(var b=new FileStream(dest,FileMode.CreateNew,FileAccess.Write))a.CopyTo(b);
                        }
                        tick(12+(++i*86/zip.Entries.Count));
                    }
                }
            }
            var folder=existing?Target:stage;
            foreach(var file in new[]{"StudyDesk.exe",@"resources\app.asar",@"resources\StudyDesk-source.zip",@"resources\LICENSE.md"})
                if(!File.Exists(Path.Combine(folder,file)))throw new IOException("安装文件缺失");
            if(!existing)Directory.Move(stage,Target);
            tick(100);
        } finally { if(Directory.Exists(stage))Directory.Delete(stage,true); }
    }
    static void Links(bool desk) {
        var uninstall=Path.Combine(Target,"Uninstall.exe");
        using(var bin=Assembly.GetExecutingAssembly().GetManifestResourceStream("Uninstall.exe")){
            if(File.Exists(uninstall)){
                if((File.GetAttributes(uninstall)&FileAttributes.ReparsePoint)!=0)throw new IOException("卸载程序路径异常。");
                using(var actual=File.OpenRead(uninstall))if(Hash(actual)!=Hash(bin))throw new IOException("已存在不同的卸载程序，请先检查安装目录。");
            }else using(var f=File.Open(uninstall,FileMode.CreateNew,FileAccess.Write))bin.CopyTo(f);
        }
        using(var k=Registry.CurrentUser.CreateSubKey(testing?Payload.TestKey:Payload.Key)){
            k.SetValue("DisplayName",label);
            k.SetValue("DisplayVersion",Payload.Version);
            k.SetValue("Publisher","StudyDesk contributors");
            k.SetValue("InstallLocation",Target);
            k.SetValue("DisplayIcon",Exe);
            k.SetValue("UninstallString","\""+uninstall+"\""+(testing?" --test-root \""+Directory.GetParent(root).Parent.FullName+"\"":""));
            k.SetValue("NoModify",1,RegistryValueKind.DWord);
            k.SetValue("NoRepair",1,RegistryValueKind.DWord);
        }
        dynamic shell=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
        foreach(var dir in desk?new[]{menu,desktop}:new[]{menu}) {
            Directory.CreateDirectory(dir);
            var path=Path.Combine(dir,label+".lnk");
            dynamic link=shell.CreateShortcut(path);
            if(File.Exists(path)&&!String.Equals((string)link.TargetPath,Exe,StringComparison.OrdinalIgnoreCase))
                throw new IOException("同名快捷方式已指向其他程序，未覆盖。\n"+path);
            link.TargetPath=Exe;link.WorkingDirectory=Target;link.IconLocation=Exe+",0";link.Arguments="";link.Save();
        }
    }
    [STAThread] static int Main(string[] args) {
        testing=args.Length==2 && args[0]=="--test-root";
        if(testing) {
            string test=Path.GetFullPath(args[1]);
            if(!File.Exists(Path.Combine(test,".studydesk-test")))return 3;
            root=Path.Combine(test,"Programs","StudyDesk");menu=Path.Combine(test,"Menu");desktop=Path.Combine(test,"Desktop");
            try { Extract(n=>{}); Links(true);return 0; }
            catch(Exception e){File.WriteAllText(Path.Combine(test,"failure.txt"),e.Message);return 1;}
        }
        if(args.Length!=0)return 2;
        root=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs","StudyDesk");
        menu=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs),"StudyDesk");
        desktop=Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
        Application.EnableVisualStyles();Application.Run(new Setup());return 0;
    }
}