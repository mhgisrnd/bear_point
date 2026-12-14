package com.bearpoint.app;

import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.nio.charset.StandardCharsets;
import java.security.KeyPairGenerator;
import java.security.KeyStore;
import java.security.Signature;
import java.security.spec.ECGenParameterSpec;
import java.util.UUID;

@CapacitorPlugin(name="DeviceEnrollment")
public final class DeviceEnrollmentPlugin extends Plugin {
    private static final String ALIAS="bearpoint_device_access_v1";
    @PluginMethod public void signedRequest(PluginCall call) {
        try {
            String action=call.getString("action", ""),owner=call.getString("ownerName", "").trim(),device=call.getString("deviceName", "").trim();
            String teamId=call.getString("teamId", ""),teamName=call.getString("teamName", "").trim();
            boolean hasTeam=!teamId.isEmpty()||!teamName.isEmpty();
            if(hasTeam && (!teamId.matches("[a-zA-Z0-9_-]{1,100}") || teamName.isEmpty() || teamName.length()>30 || teamName.chars().anyMatch(Character::isISOControl))) throw new IllegalArgumentException("신청 팀을 확인해 주세요.");
            if(!("apply".equals(action)||"reapply".equals(action)||"status".equals(action))||owner.isEmpty()||owner.length()>100||device.isEmpty()||device.length()>200||owner.matches(".*[\\r\\n].*")||device.matches(".*[\\r\\n].*")) throw new IllegalArgumentException("신청자와 기기명을 확인해 주세요.");
            KeyStore store=KeyStore.getInstance("AndroidKeyStore");store.load(null);
            var preferences=getContext().getSharedPreferences("device_access",0);
            if(!store.containsAlias(ALIAS)) {
                if(!preferences.edit().remove("installation_id").commit())throw new IllegalStateException("기기 식별자를 초기화하지 못했습니다.");
                KeyPairGenerator generator=KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_EC,"AndroidKeyStore");
                generator.initialize(new KeyGenParameterSpec.Builder(ALIAS,KeyProperties.PURPOSE_SIGN|KeyProperties.PURPOSE_VERIFY)
                    .setAlgorithmParameterSpec(new ECGenParameterSpec("secp256r1")).setDigests(KeyProperties.DIGEST_SHA256).build());
                generator.generateKeyPair();
            }
            String id=preferences.getString("installation_id",null);
            if(id==null){id=UUID.randomUUID().toString();if(!preferences.edit().putString("installation_id",id).commit())throw new IllegalStateException("기기 식별자를 저장하지 못했습니다.");}
            String publicKey=Base64.encodeToString(store.getCertificate(ALIAS).getPublicKey().getEncoded(),Base64.NO_WRAP);
            long time=System.currentTimeMillis();
            String message=action+"\n"+id+"\n"+publicKey+"\n"+owner+"\n"+device+"\n"+time;
            if(hasTeam)message+="\n"+teamId+"\n"+teamName;
            Signature signer=Signature.getInstance("SHA256withECDSA");signer.initSign((java.security.PrivateKey)store.getKey(ALIAS,null));signer.update(message.getBytes(StandardCharsets.UTF_8));
            JSObject result=new JSObject().put("installationId",id).put("publicKey",publicKey).put("ownerName",owner).put("deviceName",device).put("timestamp",time).put("signature",Base64.encodeToString(signer.sign(),Base64.NO_WRAP));
            if(hasTeam)result.put("teamId",teamId).put("teamName",teamName);
            call.resolve(result);
        } catch(Exception error) { call.reject("기기 신청 정보를 준비하지 못했습니다. "+error.getMessage()); }
    }
}
