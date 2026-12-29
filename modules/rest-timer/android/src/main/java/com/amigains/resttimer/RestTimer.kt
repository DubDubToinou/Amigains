package com.amigains.resttimer

import android.app.AlarmManager
import android.app.Notification
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.Uri
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat

private const val TAG = "RestTimer"
private const val COUNTDOWN_ID = 7301
private const val END_ID = 7302
private const val STOP = "stop"

/** Tout voyage dans l'intention : le récepteur peut se réveiller dans un processus neuf. */
data class Rest(
  val endsAt: Long, val url: String, val channelId: String, val endChannelId: String,
  val title: String, val body: String, val endTitle: String, val endBody: String
) {
  fun into(i: Intent): Intent = i.putExtra("endsAt", endsAt)
    .putExtra("texts", arrayOf(url, channelId, endChannelId, title, body, endTitle, endBody))

  companion object {
    fun from(i: Intent?): Rest? {
      val t = i?.getStringArrayExtra("texts") ?: return null
      return Rest(i.getLongExtra("endsAt", 0), t[0], t[1], t[2], t[3], t[4], t[5], t[6])
    }
  }
}

/**
 * Deux réveils visent la fin du repos, et le premier arrivé sonne :
 * - `RestService`, un service court qui garde l'application en vie. Son alarme exacte passe par un écouteur, ce qui ne
 *   demande pas l'autorisation « Alarmes et rappels ». Android l'arrête au bout de trois minutes environ ;
 * - `RestReceiver`, pour les repos plus longs ou si le service n'a pas pu démarrer. Ses alarmes sont approximatives :
 *   chacune vise un peu avant la fin, puis la suivante se rapproche.
 * Tout se passe sur le fil principal.
 */
object RestTimer {
  private val main = Handler(Looper.getMainLooper())
  private var serviceAsked = false
  private var rungFor = 0L
  /** Dernières secondes, attendues dans le récepteur. */
  private var lastWait: Runnable? = null
  private var lastWaitDone: (() -> Unit)? = null

  fun start(context: Context, rest: Rest) {
    if (rungFor == rest.endsAt) return
    val manager = NotificationManagerCompat.from(context)
    manager.cancel(END_ID)
    arm(context, rest)
    try {
      ContextCompat.startForegroundService(context, rest.into(Intent(context, RestService::class.java)))
      serviceAsked = true
    } catch (e: IllegalStateException) {
      // Démarrage refusé par Android : la notification reste, sans service.
      Log.w(TAG, "Service refusé", e)
      show(context, COUNTDOWN_ID, countdown(context, rest))
    }
  }

  fun cancel(context: Context) {
    context.getSystemService(AlarmManager::class.java).cancel(wake(context, null))
    endLastWait()
    if (serviceAsked) {
      serviceAsked = false
      // Jamais `stopService` : arrêter le service avant son passage au premier plan ferait planter l'application.
      try {
        context.startService(Intent(context, RestService::class.java).setAction(STOP))
      } catch (e: IllegalStateException) {
        Log.w(TAG, "Service déjà arrêté", e)
      }
    }
    NotificationManagerCompat.from(context).cancel(COUNTDOWN_ID)
  }

  fun ring(context: Context, rest: Rest) {
    if (rungFor == rest.endsAt) return
    rungFor = rest.endsAt
    cancel(context)
    show(context, END_ID, base(context, rest, rest.endChannelId)
      .setContentTitle(rest.endTitle).setContentText(rest.endBody)
      .setPriority(NotificationCompat.PRIORITY_HIGH).setCategory(NotificationCompat.CATEGORY_ALARM)
      .setAutoCancel(true).build())
  }

  /** Android a mis fin au service : il n'y a plus rien à arrêter. */
  fun serviceGone() { serviceAsked = false }

  /** Une alarme approximative peut glisser des trois quarts de son délai : on vise donc quatre septièmes du temps restant. */
  fun arm(context: Context, rest: Rest) {
    val left = rest.endsAt - System.currentTimeMillis()
    context.getSystemService(AlarmManager::class.java).setAndAllowWhileIdle(
      AlarmManager.RTC_WAKEUP, System.currentTimeMillis() + left * 4 / 7, wake(context, rest)
    )
  }

  fun wait(context: Context, rest: Rest, left: Long, done: () -> Unit) {
    endLastWait()
    lastWaitDone = done
    lastWait = Runnable {
      ring(context, rest)
      endLastWait()
    }.also { main.postDelayed(it, left) }
  }

  private fun endLastWait() {
    lastWait?.let(main::removeCallbacks)
    lastWait = null
    val done = lastWaitDone
    lastWaitDone = null
    done?.invoke()
  }

  private fun wake(context: Context, rest: Rest?): PendingIntent {
    val intent = Intent(context, RestReceiver::class.java)
    rest?.into(intent)
    return PendingIntent.getBroadcast(context, 0, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
  }

  /** Le système fait défiler le temps lui-même : rien à rafraîchir. */
  fun countdown(context: Context, rest: Rest): Notification =
    base(context, rest, rest.channelId)
      .setContentTitle(rest.title).setContentText(rest.body)
      .setWhen(rest.endsAt).setShowWhen(true).setUsesChronometer(true).setChronometerCountDown(true)
      .setOngoing(true).setOnlyAlertOnce(true).setSilent(true)
      .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
      .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
      .setRequestPromotedOngoing(true)
      .build()

  private fun base(context: Context, rest: Rest, channelId: String): NotificationCompat.Builder {
    val open = Intent(Intent.ACTION_VIEW, Uri.parse(rest.url)).setPackage(context.packageName)
    return NotificationCompat.Builder(context, channelId)
      .setSmallIcon(icon(context))
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setContentIntent(PendingIntent.getActivity(
        context, 0, open, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
  }

  /** L'icône posée par `expo-notifications`, sinon celle de l'application. */
  private fun icon(context: Context): Int =
    context.resources.getIdentifier("notification_icon", "drawable", context.packageName)
      .takeIf { it != 0 } ?: context.applicationInfo.icon

  private fun show(context: Context, id: Int, notification: Notification) {
    try {
      NotificationManagerCompat.from(context).notify(id, notification)
    } catch (e: SecurityException) {
      Log.w(TAG, "Notifications refusées", e)
    }
  }
}

class RestReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val rest = Rest.from(intent) ?: return
    val app = context.applicationContext
    val left = rest.endsAt - System.currentTimeMillis()
    when {
      left <= 0 -> RestTimer.ring(app, rest)
      // Trop court pour une alarme, qu'Android repousse à cinq secondes au moins : on patiente ici.
      left < 8000 -> goAsync().let { RestTimer.wait(app, rest, left, it::finish) }
      else -> RestTimer.arm(app, rest)
    }
  }
}

class RestService : Service() {
  private var alarm: AlarmManager.OnAlarmListener? = null

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val rest = Rest.from(intent)
    if (rest == null) {
      dropAlarm()
      ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
      stopSelf(startId) // Sans effet si un nouveau repos vient d'arriver.
      return START_NOT_STICKY
    }
    ServiceCompat.startForeground(
      this, COUNTDOWN_ID, RestTimer.countdown(this, rest), ServiceInfo.FOREGROUND_SERVICE_TYPE_SHORT_SERVICE
    )
    val manager = getSystemService(AlarmManager::class.java)
    dropAlarm()
    alarm = AlarmManager.OnAlarmListener { RestTimer.ring(applicationContext, rest) }.also {
      manager.setExact(AlarmManager.RTC_WAKEUP, rest.endsAt, TAG, it, Handler(Looper.getMainLooper()))
    }
    return START_NOT_STICKY
  }

  /** Trois minutes écoulées : la notification reste, et `RestReceiver` finit le travail. */
  override fun onTimeout(startId: Int) {
    RestTimer.serviceGone()
    ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_DETACH)
    stopSelf()
  }

  private fun dropAlarm() {
    alarm?.let { getSystemService(AlarmManager::class.java).cancel(it) }
    alarm = null
  }

  override fun onDestroy() {
    dropAlarm()
    super.onDestroy()
  }
}
