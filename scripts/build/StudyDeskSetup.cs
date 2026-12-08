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
    static string root, menu, desktop, testBase;
    static bool testing;
    readonly TextBox location = new TextBox { Left=28, Top=117, Width=382, AccessibleName="安装文件夹",TabIndex=0 };
    readonly Button browse = new Button { Left=420, Top=113, Width=92, Height=36, Text="浏览…",TabIndex=1 };
    readonly ProgressBar progress = new ProgressBar { Left=28, Top=230, Width=484, Height=6 };
    readonly CheckBox shortcut = new CheckBox { Left=28, Top=174, Width=430, Height=36, Text="创建桌面快捷方式", Checked=true,TabIndex=2 };
    readonly Button install = new Button { Left=366, Top=256, Width=146, Height=42, Text="安装",TabIndex=3,FlatStyle=FlatStyle.Flat,BackColor=Color.FromArgb(157,65,36),ForeColor=Color.White };
    readonly Label status = new Label { Left=28, Top=258, Width=330, Height=52, Text="仅为当前用户安装",ForeColor=Color.FromArgb(82,77,71) };
    bool busy, done;
    static string Target { get { return Path.Combine(root,Payload.Version); } }
    static string Exe { get { return Path.Combine(Target,"StudyDesk.exe"); } }
    Setup() {
        Text="StudyDesk 安装"; Font=new Font("Microsoft YaHei UI",10);
        StartPosition=FormStartPosition.CenterScreen; FormBorderStyle=FormBorderStyle.FixedDialog;
        MaximizeBox=false; AutoScaleMode=AutoScaleMode.Dpi; AutoScaleDimensions=new SizeF(96,96); ClientSize=new Size(540,320); BackColor=Color.White;
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        Controls.Add(new Label { Left=25, Top=19, Width=490, Height=44, Text="安装 StudyDesk", Font=new Font(Font.FontFamily,17,FontStyle.Bold) });
        Controls.Add(new Label { Left=28, Top=79, Width=490, Height=32, Text="安装文件夹    /    "+Payload.Version });
        Controls.AddRange(new Control[]{location,browse,progress,shortcut,install,status});
        location.Text=root;
        install.FlatAppearance.BorderSize=0;
        AcceptButton=install;
        browse.Click+=(s,e)=>{
            using(var picker=new FolderBrowserDialog { Description="选择安装文件夹",SelectedPath=location.Text }) {
                if(picker.ShowDialog(this)==DialogResult.OK)location.Text=picker.SelectedPath;
            }
        };
        location.TextChanged+=(s,e)=>{ status.Text="程序将安装在版本子文件夹中"; status.ForeColor=Color.DimGray; };
        FormClosing+=(s,e)=>{ if(busy)e.Cancel=true; };
        install.Click+=async (s,e)=>{
            if(done) {
                try { Process.Start(new ProcessStartInfo(Exe){WorkingDirectory=Target,UseShellExecute=false}); Close(); }
                catch(Exception x){MessageBox.Show(x.Message);}
                return;
            }
            try { root=ValidateRoot(location.Text); }
            catch(Exception x){ status.Text=x.Message; status.ForeColor=Color.Maroon; location.Focus(); return; }
            busy=true; install.Enabled=shortcut.Enabled=location.Enabled=browse.Enabled=false;
            try {
                status.ForeColor=Color.DimGray; status.Text="正在校验并安装…";
                await Task.Run(()=>Extract(n=>BeginInvoke(new Action(()=>progress.Value=n))));
                Links(shortcut.Checked);
                done=true; install.Text="打开 StudyDesk"; status.Text="安装完成，可从开始菜单打开。";
            } catch(Exception x) {
                status.Text="安装未完成，请检查后重试。"; shortcut.Enabled=location.Enabled=browse.Enabled=true;
                MessageBox.Show(x is PathTooLongException ? "请选择更短的安装路径。" : x.Message,Text,MessageBoxButtons.OK,MessageBoxIcon.Warning);
            } finally {busy=false;install.Enabled=true;}
        };
    }
    static string ValidateRoot(string input) {
        var path=input.Trim();
        if(path.Length<3 || !Char.IsLetter(path[0]) || path[1]!=':' || path[2]!='\\' || path.Substring(2).Contains(":"))
            throw new IOException("请选择本机磁盘上的完整路径。");
        path=Path.GetFullPath(path);
        if(path.Length<=3 || File.Exists(path) || new DriveInfo(path.Substring(0,3)).DriveType!=DriveType.Fixed)
            throw new IOException("请选择本机硬盘上的文件夹。");
        for(var d=new DirectoryInfo(path);d!=null;d=d.Parent)
            if(d.Exists && (d.Attributes&FileAttributes.ReparsePoint)!=0)throw new IOException("请选择未重定向的文件夹。");
        var previous=Registry.CurrentUser.OpenSubKey(testing?Payload.TestKey:Payload.Key);
        if(previous!=null)using(previous){
            string old=previous.GetValue("InstallLocation") as string;
            if(!String.IsNullOrEmpty(old) && Directory.Exists(old) && !String.Equals(old,Path.Combine(path,Payload.Version),StringComparison.OrdinalIgnoreCase))
                throw new IOException("此版本已安装在其他位置，请先卸载。");
        }
        return path;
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
            k.SetValue("UninstallString","\""+uninstall+"\""+(testing?" --test-root \""+Path.GetFullPath(testBase)+"\"":""));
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
        testing=(args.Length==2 || (args.Length==3 && args[2]=="--custom-no-desktop")) && args[0]=="--test-root";
        if(testing) {
            string test=testBase=Path.GetFullPath(args[1]);
            if(!File.Exists(Path.Combine(test,".studydesk-test")))return 3;
            root=Path.Combine(test,"Programs","StudyDesk");menu=Path.Combine(test,"Menu");desktop=Path.Combine(test,"Desktop");
            try { root=ValidateRoot(args.Length==3?Path.Combine(test,"自选目录 Test","StudyDesk"):root); Extract(n=>{}); Links(args.Length==2);return 0; }
            catch(Exception e){File.WriteAllText(Path.Combine(test,"failure.txt"),e.Message);return 1;}
        }
        if(args.Length!=0)return 2;
        root=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs","StudyDesk");
        menu=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs),"StudyDesk");
        desktop=Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
        Application.EnableVisualStyles();Application.Run(new Setup());return 0;
    }
}