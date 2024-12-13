<?php

namespace Database\Factories;

use App\Models\Student;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

class StudentFactory extends Factory
{
    /**
     * The name of the factory's corresponding model.
     *
     * @var string
     */
    protected $model = Student::class;

    /**
     * Define the model's default state.
     *
     * @return array
     */
    public function definition()
    {
        return [
            'name' => $this->faker->name(),
            'code' => $this->faker->unique()->numerify('STD#####'),
            'user_name' => $this->faker->unique()->userName(),
            'type_id' => null,
            'email' => $this->faker->unique()->safeEmail(),
            'phone' => $this->faker->unique()->phoneNumber(),
            'whatsapp' => $this->faker->unique()->phoneNumber(),
            'national_id' => $this->faker->unique()->numerify('############'),
            'address' => $this->faker->address(),
            'notes' => $this->faker->sentence(),
            'password' => bcrypt('password'),
            'image' => null,
            'active' => $this->faker->boolean(),
        ];
    }
}
