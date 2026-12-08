package com.bearpoint.app;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.UUID;

public class BearMessagingService extends FirebaseMessagingService {
    private static final String PREVIOUS_CHANNEL_ID = "bear_tracking_updates";

    private static Uri notificationSound(Context context) {
        // Use the resource name so the URI stays valid when APK resource IDs change.
        return new Uri.Builder().scheme(ContentResolver.SCHEME_ANDROID_RESOURCE)
            .authority(context.getPackageName()).appendPath("raw")
            .appendPath(context.getResources().getResourceEntryName(R.raw.bearpoint_push)).build();
    }

    static void createChannel(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        String channelId = context.getString(R.string.bear_tracking_notification_channel_id);
        if (manager.getNotificationChannel(channelId) != null) return;

        NotificationChannel previous = manager.getNotificationChannel(PREVIOUS_CHANNEL_ID);
        NotificationChannel channel = new NotificationChannel(
            channelId,
            context.getString(R.string.bear_tracking_notification_channel_name),
            previous == null ? NotificationManager.IMPORTANCE_DEFAULT : previous.getImportance()
        );
        Uri sound = notificationSound(context);
        AudioAttributes attributes = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
        if (previous != null) {
            channel.setVibrationPattern(previous.getVibrationPattern());
            channel.enableVibration(previous.shouldVibrate());
            boolean customSound = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                ? previous.hasUserSetSound() : !Settings.System.DEFAULT_NOTIFICATION_URI.equals(previous.getSound());
            if (customSound) {
                sound = previous.getSound();
                attributes = previous.getAudioAttributes();
            }
        }
        channel.setSound(sound, attributes);
        manager.createNotificationChannel(channel);
    }

    @Override
    public void onCreate() {
        super.onCreate();
        // Firebase can display a background notification before MainActivity starts.
        createChannel(this);
    }

    @Override
    public void onMessageReceived(RemoteMessage message) {
        if (!getSharedPreferences("bearpoint_push", Context.MODE_PRIVATE).getBoolean("notifications_enabled", true)) return;
        RemoteMessage.Notification notification = message.getNotification();
        if (notification == null) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                && ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
            return;
        }

        Intent intent = new Intent(this, MainActivity.class);
        String estimateId = message.getData().get("bear_estimate_server_id");
        if (estimateId != null && estimateId.matches("[1-9][0-9]{0,18}")) {
            intent.putExtra("bear_estimate_server_id", estimateId);
            intent.setData(android.net.Uri.parse("bearpoint://estimate/" + estimateId));
        }
        intent.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent openApp = PendingIntent.getActivity(this, 0, intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder builder = new NotificationCompat.Builder(
            this, getString(R.string.bear_tracking_notification_channel_id)
        )
            .setSmallIcon(R.drawable.ic_bearmap_notification)
            .setContentTitle(notification.getTitle() == null ? getString(R.string.app_name) : notification.getTitle())
            .setContentText(notification.getBody())
            .setContentIntent(openApp)
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
            .setAutoCancel(true);
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) builder.setSound(notificationSound(this));
        String tag = notification.getTag();
        if (tag == null) tag = message.getMessageId();
        NotificationManagerCompat.from(this).notify(tag == null ? UUID.randomUUID().toString() : tag, 0, builder.build());
    }
}
