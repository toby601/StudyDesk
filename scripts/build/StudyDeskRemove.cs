using System;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Windows.Forms;
using Microsoft.Win32;
using System.Collections.Generic;
using System.Security.Cryptography;
[assembly: AssemblyTitle("StudyDesk Uninstaller")]
[assembly: AssemblyVersion("0.3.0.9")]
static class Remove {
    static bool test;
    static string testDir;
    static string root, menu, desktop, key;
    static string Name="StudyDesk "+Payload.Version;
    static string Self { get { return Path.Combine(root,"Uninstall.exe"); } }
    static bool Same(string a,string b){return String.Equals(Path.GetFullPath(a),Path.GetFullPath(b),StringComparison.OrdinalIgnoreCase);}
    static string Hash(string path) {
        using(var f=File.OpenRead(path))using(var sha=SHA256.Create())return BitConverter.ToString(sha.ComputeHash(f)).Replace("-","");
    }
    static void Guard(string path) {
        if((File.GetAttributes(path)&FileAttributes.ReparsePoint)!=0)throw new IOException("检测到重定向路径，已停止卸载。\n"+path);
    }
    static void Uninstall() {
        Guard(Path.GetDirectoryName(root));Guard(root);Guard(Self);
        if(Hash(Self)!=Hash(Application.ExecutablePath))throw new IOException("卸载程序与安装记录不一致。");
        var files=new List<string>();
        var dirs=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach(var line in Payload.Files) {
            var f=Path.Combine(root,line.Substring(65));
            if(!Path.GetFullPath(f).StartsWith(root+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))throw new IOException("无效路径");
            for(var d=Path.GetDirectoryName(f);!Same(d,root);d=Path.GetDirectoryName(d)){
                if(Directory.Exists(d))Guard(d);
                dirs.Add(d);
            }
            if(!File.Exists(f))continue;
            Guard(f);
            if(Hash(f)==line.Substring(0,64))files.Add(f);
        }
        if(!test && Process.GetProcessesByName("StudyDesk").Length>0)throw new IOException("请完全退出 StudyDesk 后重试。");
        dynamic shell=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
        foreach(var dir in new[]{menu,desktop}){
            var link=Path.Combine(dir,Name+".lnk");
            if(File.Exists(link)){
                Guard(link);
                string target=shell.CreateShortcut(link).TargetPath;
                if(!String.IsNullOrEmpty(target)&&Same(target,Path.Combine(root,"StudyDesk.exe")))File.Delete(link);
            }
        }
        foreach(var f in files)File.Delete(f);
        foreach(var d in dirs.OrderByDescending(x=>x.Length))
            if(Directory.Exists(d)&&!Directory.EnumerateFileSystemEntries(d).Any())Directory.Delete(d);
        Registry.CurrentUser.DeleteSubKey(key,false);
        File.Delete(Self);
        if(!Directory.EnumerateFileSystemEntries(root).Any())Directory.Delete(root);
    }
    [STAThread]static int Main(string[] args){
        test=args.Length==2 && args[0]=="--test-root";
        if(test){
            testDir=Path.GetFullPath(args[1]);
            if(!File.Exists(Path.Combine(testDir,".studydesk-test")))return 3;
            root=Path.Combine(testDir,"Programs","StudyDesk",Payload.Version);
            menu=Path.Combine(testDir,"Menu");desktop=Path.Combine(testDir,"Desktop");key=Payload.TestKey;
        }else{
            if(args.Length!=0)return 2;
            root=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs","StudyDesk",Payload.Version);
            menu=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs),"StudyDesk");
            desktop=Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
            key=Payload.Key;
        }
        try {
            using(var record=Registry.CurrentUser.OpenSubKey(key)){
                var registered=record==null?null:record.GetValue("InstallLocation") as string;
                if(String.IsNullOrEmpty(registered) || !Path.IsPathRooted(registered) || Path.GetFileName(registered)!=Payload.Version)
                    throw new IOException("找不到有效的安装记录。");
                root=Path.GetFullPath(registered);
                if(test && !root.StartsWith(testDir+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))return 3;
                for(var d=new DirectoryInfo(root);d!=null;d=d.Parent)Guard(d.FullName);
            }
            if(Same(Application.ExecutablePath,Self)){
                var temp=Path.Combine(test?testDir:Path.GetTempPath(),"StudyDesk-remove-"+Guid.NewGuid().ToString("N")+".exe");
                File.Copy(Self,temp,false);
                Process.Start(new ProcessStartInfo(temp,test?"--test-root \""+testDir+"\"":""){UseShellExecute=false});
                return 0;
            }
            if(!Path.GetFileName(Application.ExecutablePath).StartsWith("StudyDesk-remove-"))return 2;
            for(int i=0;i<40;i++){
                try{using(File.Open(Self,FileMode.Open,FileAccess.Read,FileShare.None)){} break;}
                catch(IOException){System.Threading.Thread.Sleep(100);}
            }
                if(!test && MessageBox.Show("仅移除 "+Name+" 和对应快捷方式。其他版本、学习资料及修改过的文件将保留。请先退出程序。","卸载 StudyDesk",MessageBoxButtons.OKCancel,MessageBoxIcon.Question)!=DialogResult.OK)return 0;
            Uninstall();
            if(test)File.WriteAllText(Path.Combine(testDir,"removed.txt"),Application.ExecutablePath);
            else MessageBox.Show(Name+" 已卸载。学习资料已保留。","StudyDesk");
            return 0;
        }catch(Exception ex){
            if(test)File.WriteAllText(Path.Combine(testDir,"remove-error.txt"),ex.Message);
            else MessageBox.Show(ex.Message,"卸载未完成");
            return 1;
        }
    }
}