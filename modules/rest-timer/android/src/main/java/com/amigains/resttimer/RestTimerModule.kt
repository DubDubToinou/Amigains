package com.amigains.resttimer

import android.os.Handler
import android.os.Looper
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

class RestOptions : Record {
  @Field val endsAt: Double = 0.0
  @Field val url: String = ""
  @Field val channelId: String = ""
  @Field val endChannelId: String = ""
  @Field val title: String = ""
  @Field val body: String = ""
  @Field val endTitle: String = ""
  @Field val endBody: String = ""
}

/**
 * Repos en cours quand l'application n'est plus à l'écran. L'application ouverte s'en charge elle-même :
 * ici, on ne prend le relais qu'à la mise en arrière-plan, et on le rend au retour.
 */
class RestTimerModule : Module() {
  private var rest: Rest? = null
  private var away = false

  private val context get() = appContext.reactContext?.applicationContext

  override fun definition() = ModuleDefinition {
    Name("RestTimer")

    Function("set") { o: RestOptions? ->
      val next = o?.run { Rest(endsAt.toLong(), url, channelId, endChannelId, title, body, endTitle, endBody) }
      Handler(Looper.getMainLooper()).post {
        rest = next
        if (away) handOver()
      }
    }

    OnActivityEntersBackground {
      away = true
      handOver()
    }

    OnActivityEntersForeground {
      away = false
      context?.let { RestTimer.cancel(it) }
    }
  }

  private fun handOver() {
    val c = context ?: return
    val r = rest
    if (r != null && r.endsAt > System.currentTimeMillis()) RestTimer.start(c, r) else RestTimer.cancel(c)
  }
}
