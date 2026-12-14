package com.bearpoint.app;

import org.junit.Test;
import static org.junit.Assert.*;

public class GpsTrackIdleTest {
    @Test public void autoSaveRequiresOneFullHourWithoutSavedLocation() {
        long lastSaved = 1000;
        assertFalse(GpsTrackConfig.shouldAutoSave(lastSaved + 3599999, lastSaved));
        assertTrue(GpsTrackConfig.shouldAutoSave(lastSaved + 3600000, lastSaved));
        assertFalse(GpsTrackConfig.shouldAutoSave(lastSaved - 1, lastSaved));
        assertFalse(GpsTrackConfig.shouldAutoSave(lastSaved + 3600000, lastSaved + 1000));
    }
}
