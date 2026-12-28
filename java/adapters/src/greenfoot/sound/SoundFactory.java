/*
 This file replaces greenfoot.sound.SoundFactory of the Greenfoot program.
 Copyright (C) 2005-2009,2011,2012  Poul Henriksen and Michael Kolling
 Modified 2026 for Greenfoot Web: sounds are played by the browser.

 This program is free software; you can redistribute it and/or
 modify it under the terms of the GNU General Public License
 as published by the Free Software Foundation; either version 2
 of the License, or (at your option) any later version.

 This program is distributed in the hope that it will be useful,
 but WITHOUT ANY WARRANTY; without even the implied warranty of
 MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 GNU General Public License for more details.

 You should have received a copy of the GNU General Public License
 along with this program; if not, write to the Free Software
 Foundation, Inc., 51 Franklin Street, Fifth Floor, Boston, MA  02110-1301, USA.

 This file is subject to the Classpath exception as provided in the
 LICENSE.txt file that accompanied this code.
 */
package greenfoot.sound;

import greenfoot.util.GreenfootUtil;
import java.io.IOException;
import java.net.URL;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

public class SoundFactory {
    private static final SoundFactory instance = new SoundFactory();
    private final SoundCollection soundCollection = new SoundCollection();
    private final Map<Integer, BrowserSound> active = new ConcurrentHashMap<>();
    private int nextId;

    public static SoundFactory getInstance() { return instance; }
    public SoundCollection getSoundCollection() { return soundCollection; }

    public synchronized Sound createSound(String file, boolean quiet) {
        try {
            URL url = GreenfootUtil.getURL(file, "sounds");
            return new BrowserSound(++nextId, url.getPath().substring(1));
        } catch (IOException e) {
            if (!quiet) SoundExceptionHandler.handleIOException(e, file);
            return null;
        }
    }

    /** Called when the browser has finished playing a sound that was not looping. */
    public void ended(int id) {
        BrowserSound sound = active.remove(id);
        if (sound != null) sound.state = State.STOPPED;
    }

    private enum State { STOPPED, PLAYING, PAUSED }

    private final class BrowserSound implements Sound {
        private final int id;
        private final String path;
        private volatile State state = State.STOPPED;
        private int volume = 100;

        BrowserSound(int id, String path) {
            this.id = id;
            this.path = path;
        }

        private void send(String action) { greenfootweb.SoundBridge.send(id, action, path, volume); }

        private void start(String action) {
            state = State.PLAYING;
            active.put(id, this);
            send(action);
        }

        @Override public void play() { start("play"); }
        @Override public void loop() { start("loop"); }

        @Override public void pause() {
            if (state != State.PLAYING) return;
            state = State.PAUSED;
            send("pause");
        }

        @Override public void stop() {
            if (state == State.STOPPED) return;
            state = State.STOPPED;
            active.remove(id);
            send("stop");
        }

        @Override public void close() { stop(); }

        @Override public void setVolume(int level) {
            volume = Math.max(0, Math.min(100, level));
            send("volume");
        }

        @Override public int getVolume() { return volume; }
        @Override public boolean isPlaying() { return state == State.PLAYING; }
        @Override public boolean isPaused() { return state == State.PAUSED; }
        @Override public boolean isStopped() { return state == State.STOPPED; }
    }
}
