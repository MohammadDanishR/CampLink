package camp;

import java.util.*;
import java.security.*;
import javax.crypto.*;
import javax.crypto.spec.PBEKeySpec;
import jakarta.servlet.http.*;
import org.springframework.web.servlet.*;
import org.springframework.web.servlet.config.annotation.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.boot.*;
import org.springframework.core.env.Environment;
import static org.springframework.http.HttpStatus.*;
import static camp.Ledger.check;

@RestController
public class Access implements WebMvcConfigurer, HandlerInterceptor, CommandLineRunner {
    private final JdbcTemplate db;
    final boolean demo;
    static final String ROLES="ADMIN DISTRICT CAMP WAREHOUSE NGO VOLUNTEER DONOR CITIZEN";
    Access(JdbcTemplate db,Environment env){
        this.db=db;
        demo=Arrays.asList(env.getActiveProfiles()).contains("demo");
    }
    static String derive(String secret,String salt) {
        try {
            PBEKeySpec key=new PBEKeySpec(secret.toCharArray(),Base64.getDecoder().decode(salt),600000,256);
            return salt+":"+Base64.getEncoder().encodeToString(SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(key).getEncoded());
        } catch(GeneralSecurityException e){ throw new IllegalStateException(e); }
    }
    void create(String user,String password,String role) {
        check(user.matches("[a-z0-9._-]{3,50}") && password.length()>=12 && password.length()<=120,"Use a 3–50 character lowercase login and a password with 12–120 characters");
        check(Arrays.asList(ROLES.split(" ")).contains(role),"Unknown role");
        byte[] salt=new byte[16]; new SecureRandom().nextBytes(salt);
        db.update("insert into account(login,credential,authority) values(?,?,?)",user,derive(password,Base64.getEncoder().encodeToString(salt)),role);
    }
    public void run(String... args){
        if(db.queryForObject("select count(*) from account where authority='ADMIN'",Integer.class)==0){
            String pw=System.getenv("CAMPLINK_ADMIN_PASSWORD");
            if(demo && (pw==null || pw.isBlank())) return;
            if(pw==null) throw new IllegalStateException("Set CAMPLINK_ADMIN_PASSWORD on first setup (12+ characters)");
            create("admin",pw,"ADMIN");
        }
    }
    static String role(HttpSession s){return (String)s.getAttribute("role");}
    static String user(HttpSession s){return (String)s.getAttribute("user");}
    static boolean is(HttpSession s,String roles){
        return "ADMIN".equals(role(s)) || Arrays.asList(roles.split(" ")).contains(role(s));
    }
    static void require(HttpSession s,String roles){
        if(!is(s,roles)) throw new ResponseStatusException(FORBIDDEN,"You do not have permission for this operation.");
    }
    @GetMapping("/api/session")
    public Map<String,Object> session(HttpSession s){
        Map<String,Object> info=new HashMap<>();
        info.put("role",role(s)); info.put("user",user(s)); info.put("demo",demo);
        if("CITIZEN".equals(role(s))){
            db.query("select full_name,callback from citizen_profile where login=?",rs->{
                info.put("fullName",rs.getString(1)); info.put("callback",rs.getString(2));
            },user(s));
        }
        return info;
    }
    @PostMapping("/api/login")
    public Map<String,Object> login(@RequestBody Map<String,String> body,HttpServletRequest req){
        String u=body.getOrDefault("user","").trim().toLowerCase(Locale.ROOT);
        String password=body.getOrDefault("password","");
        String r=null;
        for(Map<String,Object> row:db.queryForList("select * from account where login=?",u)){
            String stored=row.get("credential").toString();
            if(password.length()<=120 && MessageDigest.isEqual(stored.getBytes(),derive(password,stored.split(":")[0]).getBytes())) r=row.get("authority").toString();
        }
        if(r!=null && !("CITIZEN".equals(r)?"citizen":"staff").equals(body.get("portal"))) throw new ResponseStatusException(FORBIDDEN,"Use the other portal for this account.");
        if(r==null) throw new ResponseStatusException(UNAUTHORIZED,"Check your login and password");
        req.getSession().invalidate();
        HttpSession s=req.getSession(true);
        s.setAttribute("role",r); s.setAttribute("user",u);
        return session(s);
    }
    @PostMapping("/api/logout")
    public Map<String,String> logout(HttpSession s){s.invalidate();return Collections.emptyMap();}
    @Override public void addInterceptors(InterceptorRegistry registry){
        registry.addInterceptor(this).addPathPatterns("/api/**");
    }
    @Override public boolean preHandle(HttpServletRequest req,HttpServletResponse res,Object handler){
        res.setHeader("Cache-Control","no-store");
        String p=req.getRequestURI();
        boolean write=!"GET".equals(req.getMethod());
        if(write && !"1".equals(req.getHeader("X-CampLink"))) throw new ResponseStatusException(FORBIDDEN,"Missing X-CampLink header");
        if(Arrays.asList("/api/public","/api/register","/api/guest","/api/session").contains(p)||p.equals("/api/login")) return true;
        HttpSession s=req.getSession();
        if(role(s)==null) throw new ResponseStatusException(UNAUTHORIZED,"Sign in again");
        if(p.equals("/api/ticket")||p.equals("/api/photo")) return true;
        if("CITIZEN".equals(role(s)) && !Arrays.asList("/api/board","/api/revision","/api/logout").contains(p)) require(s,"DISTRICT");
        if(Arrays.asList("/api/logout","/api/board","/api/action","/api/revision","/api/feed","/api/message").contains(p)) return true;
        // Original single-counter API is restricted to administrators.
        require(s,"ADMIN");
        if(write) db.update("insert into work_log(actor,action,stamp) values(?,?,?)",user(s),"Attempt "+p,System.currentTimeMillis());
        return true;
    }
}
