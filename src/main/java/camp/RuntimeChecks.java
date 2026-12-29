package camp;

import org.springframework.stereotype.Component;
import org.springframework.web.bind.annotation.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.core.env.Environment;
import org.springframework.web.filter.OncePerRequestFilter;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.util.*;

@RestController
public class RuntimeChecks extends OncePerRequestFilter {
    private final JdbcTemplate db;
    private final boolean hosted;
    RuntimeChecks(JdbcTemplate db, Environment env){
        this.db=db;
        List<String> profiles=Arrays.asList(env.getActiveProfiles());
        hosted=profiles.contains("hosted");
        if(profiles.contains("demo")&&(hosted||!"127.0.0.1".equals(env.getProperty("server.address"))))
            throw new IllegalStateException("Demo requires loopback only.");
    }
    private long minute = -1;
    private final Map<String,Integer> attempts = new HashMap<>();
    private synchronized boolean allowLogin(String address,int maximum) {
        long window = System.currentTimeMillis()/60000;
        if(window != minute) {
            attempts.clear();
            minute = window;
        }
        if(attempts.size() >= 10000 && !attempts.containsKey(address)) return false;
        return attempts.merge(address,1,Integer::sum) <= maximum;
    }
    @GetMapping("/healthz") public Map<String,String> health(){
        db.queryForObject("select 1",Integer.class);
        return Map.of("status","ok");
    }
    @Override protected void doFilterInternal(HttpServletRequest req,HttpServletResponse res,FilterChain chain)throws IOException, ServletException{
        res.setHeader("X-Content-Type-Options","nosniff");
        res.setHeader("X-Frame-Options","DENY");
        res.setHeader("Referrer-Policy","no-referrer");
        res.setHeader("Permissions-Policy","geolocation=(self), microphone=(self), camera=(self)");
        res.setHeader("Content-Security-Policy","default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://*.tile.openstreetmap.org https://tile.openstreetmap.org; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'");
        if(hosted)res.setHeader("Strict-Transport-Security","max-age=31536000");
        if(req.getContentLengthLong()>65536){res.sendError(413);return;}
        if ("POST".equals(req.getMethod()) && Arrays.asList("/api/login","/api/guest","/api/register","/api/ticket").contains(req.getRequestURI())) {
            // Only the bundled private proxy may set this header in hosted mode.
            String client = hosted ? req.getHeader("X-Real-IP") : null;
            if (!allowLogin(req.getRequestURI()+":"+(client == null ? req.getRemoteAddr() : client),switch(req.getRequestURI()){case "/api/guest","/api/register" -> 5; case "/api/ticket" -> 60; default -> 15;})) {
                res.setHeader("Retry-After","60");
                res.sendError(429);
                return;
            }
        }
        chain.doFilter(req,res);
    }
}
