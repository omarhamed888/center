<?php

namespace App\Identity;

enum IdentityMode: string
{
    case Legacy = 'legacy';
    case Nest = 'nest';
}
